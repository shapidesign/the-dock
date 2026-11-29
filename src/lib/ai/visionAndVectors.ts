import {
  getGenerativeModel,
  Schema,
  type InlineDataPart,
  type Part,
} from "firebase/ai";
import { getFirebaseClient } from "@/lib/firebase/client";
import { deterministicFeatureVector } from "@/lib/dock-utils";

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

/**
 * Uses Firebase AI Logic (`firebase/ai` Gemini Flash) when configured to analyze
 * visual style, subject, and tags directly from an uploaded/pasted image or text.
 */
export async function analyzeCargoWithFirebaseAI(params: {
  title: string;
  kind: string;
  imageBlob?: Blob | null;
  textContext?: string;
}): Promise<VisionEnrichmentResult | null> {
  const fb = getFirebaseClient();
  if (!fb) return null;

  try {
    const model = getGenerativeModel(fb.ai, {
      model: "gemini-2.5-flash",
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: visionSchema,
        temperature: 0.3,
      },
    });

    const prompt = `Analyze this ${params.kind} in a personal design & inspiration catalog. Title: "${params.title}". ${
      params.textContext ? `Context: ${params.textContext}` : ""
    }`;

    const parts: Array<string | Part> = [prompt];
    if (params.imageBlob && params.imageBlob.size < 18 * 1024 * 1024) {
      parts.push(await blobToInlinePart(params.imageBlob));
    }

    const result = await model.generateContent(parts);
    const parsed = JSON.parse(result.response.text()) as VisionEnrichmentResult;
    return {
      aiSummary: (parsed.aiSummary || "").slice(0, 1200),
      suggestedTags: (parsed.suggestedTags || [])
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 6),
      detectedCreator: parsed.detectedCreator?.trim() || undefined,
    };
  } catch {
    return null;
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
