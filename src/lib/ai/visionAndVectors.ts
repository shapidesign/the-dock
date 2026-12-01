import { deterministicFeatureVector, normalizeSuggestedTags } from "@/lib/dock-utils";

export interface VisionEnrichmentResult {
  aiSummary: string;
  suggestedTags: string[];
  detectedCreator?: string;
}

/**
 * Downscales any browser-decodable image (including WebP, PNG, AVIF, SVG) to <=384px JPEG
 * (~12 KB, flat single-tile Gemini vision token tier) before sending to `/api/vision`.
 */
async function shrinkForVision(blob: Blob): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  const drawToJpeg = async (
    source: CanvasImageSource,
    srcW: number,
    srcH: number
  ): Promise<Blob | null> => {
    const scale = Math.min(1, 384 / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, w, h);
    return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.72));
  };

  if (typeof createImageBitmap === "function" && blob.type !== "image/svg+xml") {
    try {
      const bitmap = await createImageBitmap(blob);
      try {
        const out = await drawToJpeg(bitmap, bitmap.width, bitmap.height);
        if (out) return out;
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall back to HTMLImageElement decode below
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });
    return await drawToJpeg(img, img.naturalWidth || img.width || 384, img.naturalHeight || img.height || 384);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function blobToInlineData(blob: Blob): Promise<{ mimeType: string; data: string } | null> {
  try {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    const [, base64 = ""] = dataUrl.split(",");
    if (!base64) return null;
    return {
      data: base64,
      mimeType: blob.type || "image/jpeg",
    };
  } catch {
    return null;
  }
}

/** Same-origin proxy when Storage or a remote preview blocks a direct fetch. */
export async function fetchImageBlob(url: string): Promise<Blob | null> {
  const pull = async (target: string) => {
    const res = await fetch(target);
    if (!res.ok) return null;
    const blob = await res.blob();
    return blob.size > 0 ? blob : null;
  };
  try {
    const direct = await pull(url);
    if (direct) return direct;
  } catch {
    // CORS — retry through same-origin proxy below
  }
  if (url.startsWith("data:") || url.startsWith("blob:")) return null;
  try {
    return await pull(`/api/download?url=${encodeURIComponent(url)}`);
  } catch {
    return null;
  }
}

/**
 * Suggests tags & visual summary via `/api/vision` (server-side Gemini Flash-Lite),
 * shrinking images client-side to a 384px JPEG first and falling back to server-side
 * `imageUrl` fetch if browser canvas/CORS cannot read the image.
 */
export async function analyzeCargoWithFirebaseAI(params: {
  title: string;
  kind: string;
  imageBlob?: Blob | null;
  imageUrl?: string | null;
  textContext?: string;
  existingTags?: string[];
  catalogTags?: string[];
  sourceHint?: string;
  idToken?: string | null;
}): Promise<VisionEnrichmentResult | { error: string }> {
  if (!params.idToken) return { error: "יש להתחבר כדי לקבל תגיות חכמות" };

  let blob = params.imageBlob ?? null;
  if (!blob && params.imageUrl) {
    blob = await fetchImageBlob(params.imageUrl);
  }

  let inlineData: { mimeType: string; data: string } | null = null;
  if (blob && blob.size < 18 * 1024 * 1024) {
    const shrunk = await shrinkForVision(blob);
    inlineData = await blobToInlineData(shrunk ?? blob);
  }

  try {
    const res = await fetch("/api/vision", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${params.idToken}`,
      },
      body: JSON.stringify({
        title: params.title,
        kind: params.kind,
        textContext: params.textContext,
        existingTags: params.existingTags,
        catalogTags: params.catalogTags,
        sourceHint: params.sourceHint,
        inlineData,
        imageUrl: inlineData ? null : params.imageUrl ?? null,
      }),
    });
    if (!res.ok) {
      const reason = await res
        .json()
        .then((j: { error?: string }) => j.error)
        .catch(() => undefined);
      console.warn("[vision]", res.status, reason);
      return {
        error:
          res.status === 401
            ? "ההתחברות פגה, נסו לרענן"
            : res.status === 503
            ? "שירות התגיות החכמות לא מוגדר בשרת"
            : "שירות התגיות לא הגיב, נסו שוב",
      };
    }
    const parsed = (await res.json()) as VisionEnrichmentResult;
    return {
      aiSummary: (parsed.aiSummary || "").slice(0, 1200),
      suggestedTags: normalizeSuggestedTags(parsed.suggestedTags || [], params.existingTags ?? []),
      detectedCreator: parsed.detectedCreator?.trim() || undefined,
    };
  } catch {
    return { error: "אין חיבור לשירות התגיות" };
  }
}

/**
 * Computes a 768-dim embedding via `/api/embed` (Gemini `gemini-embedding-001`)
 * and optionally persists `FieldValue.vector` onto Firestore via Admin SDK.
 * Falls back cleanly to deterministic 768-dim local feature vectors if offline.
 */
export async function computeCargoEmbedding(params: {
  text: string;
  idToken?: string | null;
  itemId?: string;
}): Promise<number[]> {
  try {
    const res = await fetch("/api/embed", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(params.idToken ? { Authorization: `Bearer ${params.idToken}` } : {}),
      },
      body: JSON.stringify({
        text: params.text,
        itemId: params.itemId,
      }),
    });

    if (res.ok) {
      const json = (await res.json()) as { vector?: number[] };
      if (Array.isArray(json.vector) && json.vector.length === 768) {
        return json.vector;
      }
    }
  } catch {
    // Fall back to deterministic feature vector
  }
  return deterministicFeatureVector(params.text, 768);
}
