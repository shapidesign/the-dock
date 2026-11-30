import {
  getGenerativeModel,
  Schema,
  ThinkingLevel,
  type GenerationConfig,
  type InlineDataPart,
  type Part,
} from "firebase/ai";
import { getFirebaseClient } from "@/lib/firebase/client";
import { deterministicFeatureVector, normalizeSuggestedTags } from "@/lib/dock-utils";

export interface VisionEnrichmentResult {
  aiSummary: string;
  suggestedTags: string[];
  detectedCreator?: string;
}

const visionSchema = Schema.object({
  properties: {
    aiSummary: Schema.string({
      description:
        "Concise 1-2 sentence visual & stylistic description naming medium, color mood, composition, era, and design discipline.",
    }),
    suggestedTags: Schema.array({
      items: Schema.string(),
      description: "Up to 5 lowercase design/style/subject tags.",
    }),
    detectedCreator: Schema.string({
      description:
        "Name of artist, industrial designer, architect, or studio if confidently recognizable; empty string otherwise.",
    }),
  },
  required: ["aiSummary", "suggestedTags"],
});

/**
 * Cheapest Gemini Developer API models that accept an image and return JSON.
 * 2.5 Flash-Lite is $0.10 / $0.40 per 1M tokens; 3.1 Flash-Lite ($0.25 / $1.50)
 * is the fallback if that model is rejected.
 */
const VISION_ATTEMPTS: Array<{ model: string; generationConfig: GenerationConfig }> = [
  {
    model: "gemini-2.5-flash-lite",
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: visionSchema,
      temperature: 0.2,
      maxOutputTokens: 512,
      thinkingConfig: { thinkingBudget: 0 },
    },
  },
  {
    model: "gemini-3.1-flash-lite",
    generationConfig: {
      responseMimeType: "application/json",
      responseSchema: visionSchema,
      maxOutputTokens: 512,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
    },
  },
];

function modelRejected(err: unknown): boolean {
  const msg = String(err instanceof Error ? err.message : err);
  return /404|not found|unsupported|invalid model|shut down|thinkingBudget|thinking_budget|ThinkingConfig/i.test(msg);
}

/** 384px is Gemini 2.5's flat 258-token image tier; larger thumbs tile into more tokens. */
async function shrinkForVision(blob: Blob): Promise<Blob> {
  if (typeof createImageBitmap !== "function" || typeof document === "undefined") return blob;
  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, 384 / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    if (scale === 1 && blob.size < 120_000) {
      bitmap.close();
      return blob;
    }
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return blob;
    }
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const out = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.7));
    return out ?? blob;
  } catch {
    return blob;
  }
}

async function blobToInlinePart(blob: Blob): Promise<InlineDataPart> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
  const [, base64 = ""] = dataUrl.split(",");
  return {
    type: "inlineData",
    inlineData: {
      data: base64,
      mimeType: blob.type || "image/webp",
    },
  };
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
    // CORS
  }
  try {
    return await pull(`/api/download?url=${encodeURIComponent(url)}`);
  } catch {
    return null;
  }
}

/**
 * Suggests tags from an image via Firebase AI Logic, using the cheapest
 * Gemini model that still accepts image input and structured JSON.
 */
export async function analyzeCargoWithFirebaseAI(params: {
  title: string;
  kind: string;
  imageBlob?: Blob | null;
  textContext?: string;
}): Promise<VisionEnrichmentResult | null> {
  const fb = getFirebaseClient();
  if (!fb) return null;

  const prompt = `Analyze this ${params.kind} in a personal design and inspiration catalog. Title: "${params.title}". ${
    params.textContext ? `Context: ${params.textContext}` : ""
  } Base the tags on what is actually visible.`;

  const parts: Array<string | Part> = [prompt];
  if (params.imageBlob && params.imageBlob.size < 18 * 1024 * 1024) {
    parts.push(await blobToInlinePart(await shrinkForVision(params.imageBlob)));
  }

  for (let i = 0; i < VISION_ATTEMPTS.length; i++) {
    const attempt = VISION_ATTEMPTS[i];
    try {
      const model = getGenerativeModel(fb.ai, {
        model: attempt.model,
        generationConfig: attempt.generationConfig,
      });
      const result = await model.generateContent(parts);
      const parsed = JSON.parse(result.response.text()) as VisionEnrichmentResult;
      return {
        aiSummary: (parsed.aiSummary || "").slice(0, 1200),
        suggestedTags: normalizeSuggestedTags(parsed.suggestedTags || []),
        detectedCreator: parsed.detectedCreator?.trim() || undefined,
      };
    } catch (err) {
      if (i < VISION_ATTEMPTS.length - 1 && modelRejected(err)) continue;
      return null;
    }
  }
  return null;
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
