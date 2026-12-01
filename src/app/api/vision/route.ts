import { NextRequest, NextResponse } from "next/server";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { normalizeSuggestedTags } from "@/lib/dock-utils";

const ALLOWED_IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/heic",
  "image/heif",
]);

const PLACEHOLDER_CREATOR = /^(unknown|none|n\/a|null|unidentified|anonymous|-)$/i;

/**
 * Cheapest active Gemini Flash-Lite models with vision + structured JSON output.
 * Cascades to the evergreen `gemini-flash-lite-latest` alias so future version
 * retirements never break smart tagging.
 */
const VISION_ATTEMPTS = [
  { model: "gemini-3.5-flash-lite", thinkingConfig: { thinkingLevel: "MINIMAL" } },
  { model: "gemini-3.1-flash-lite", thinkingConfig: { thinkingLevel: "MINIMAL" } },
  { model: "gemini-flash-lite-latest", thinkingConfig: undefined },
] as const;

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    aiSummary: {
      type: "STRING",
      description:
        "Concise 1-2 sentence visual & stylistic description naming medium, color mood, composition, era, and design discipline.",
    },
    suggestedTags: {
      type: "ARRAY",
      items: { type: "STRING" },
      description: "5 to 6 concise, specific design/style/subject/medium tags.",
    },
    detectedCreator: {
      type: "STRING",
      description:
        "Name of artist, industrial designer, architect, author, or studio if confidently recognizable; empty string otherwise.",
    },
  },
  required: ["aiSummary", "suggestedTags"],
};

function isAllowedRemoteUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "0.0.0.0" ||
      h === "::1" ||
      h.startsWith("10.") ||
      h.startsWith("192.168.") ||
      h === "169.254.169.254"
    ) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

async function fetchRemoteInlineImage(
  rawUrl: string
): Promise<{ inlineData?: { mimeType: string; data: string }; svgText?: string } | null> {
  if (rawUrl.startsWith("data:image/")) {
    const match = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i.exec(rawUrl);
    if (match && ALLOWED_IMAGE_MIMES.has(match[1].toLowerCase()) && match[2].length < 8_000_000) {
      return { inlineData: { mimeType: match[1].toLowerCase(), data: match[2] } };
    }
    return null;
  }

  const safeUrl = isAllowedRemoteUrl(rawUrl);
  if (!safeUrl) return null;

  try {
    const res = await fetch(safeUrl.toString(), {
      headers: { "User-Agent": "TheDockInspirationApp/1.0" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;

    const rawMime = (res.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > 10 * 1024 * 1024) return null;

    if (rawMime === "image/svg+xml") {
      return { svgText: new TextDecoder().decode(bytes).slice(0, 3000) };
    }

    const mimeType =
      rawMime === "image/jpg"
        ? "image/jpeg"
        : ALLOWED_IMAGE_MIMES.has(rawMime)
        ? rawMime
        : "image/jpeg";

    return {
      inlineData: {
        mimeType,
        data: Buffer.from(bytes).toString("base64"),
      },
    };
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    return NextResponse.json({ error: "GEMINI_API_KEY is not configured." }, { status: 503 });
  }

  // Require an authenticated Firebase session so unauthenticated callers cannot spend API quota
  const authHeader = req.headers.get("authorization");
  const admin = getFirebaseAdmin();
  if (!authHeader?.startsWith("Bearer ") || !admin) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const uid = await admin.verifyIdToken(authHeader.slice(7));
  if (!uid) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      title?: string;
      kind?: string;
      textContext?: string;
      existingTags?: string[];
      catalogTags?: string[];
      sourceHint?: string;
      inlineData?: { mimeType?: string; data?: string } | null;
      imageUrl?: string | null;
    };

    const title = (body.title || "").trim().slice(0, 300);
    const kind = (body.kind || "item").trim().slice(0, 40);
    const existingTags = Array.isArray(body.existingTags)
      ? body.existingTags.filter((t): t is string => typeof t === "string").slice(0, 40)
      : [];
    const catalogTags = Array.isArray(body.catalogTags)
      ? body.catalogTags.filter((t): t is string => typeof t === "string").slice(0, 40)
      : [];
    const sourceHint = typeof body.sourceHint === "string" ? body.sourceHint.trim().slice(0, 200) : "";

    let inlineData: { mimeType: string; data: string } | null = null;
    let extraContext = (body.textContext || "").trim().slice(0, 4000);

    const clientMime = body.inlineData?.mimeType?.toLowerCase() ?? "";
    if (
      body.inlineData?.data &&
      body.inlineData.data.length < 8_000_000 &&
      ALLOWED_IMAGE_MIMES.has(clientMime)
    ) {
      inlineData = { mimeType: clientMime, data: body.inlineData.data };
    } else if (body.imageUrl && typeof body.imageUrl === "string") {
      const remote = await fetchRemoteInlineImage(body.imageUrl);
      if (remote?.inlineData) inlineData = remote.inlineData;
      if (remote?.svgText && !extraContext) extraContext = remote.svgText;
    }

    const hebrewCatalogRatio =
      catalogTags.length > 0
        ? catalogTags.filter((t) => /[\u0590-\u05FF]/.test(t)).length / catalogTags.length
        : /[\u0590-\u05FF]/.test(`${title} ${extraContext}`)
        ? 1
        : 0;
    const tagLangRule =
      hebrewCatalogRatio >= 0.5
        ? "Write suggestedTags in concise Hebrew (1-2 words each, matching the catalog's Hebrew vocabulary where relevant)."
        : "Write suggestedTags in concise lowercase English (1-2 words each).";

    const promptLines = [
      `Analyze this ${kind} in a personal design, art, and inspiration catalog.`,
      title ? `Title: "${title}".` : "",
      extraContext ? `Context: ${extraContext}` : "",
      existingTags.length > 0
        ? `Already assigned tags (DO NOT repeat these): ${existingTags.join(", ")}.`
        : "",
      catalogTags.length > 0
        ? `The owner's existing tag vocabulary, most relevant first: ${catalogTags.join(", ")}. Prefer these exact spellings whenever one genuinely fits, so the catalog stays consistent; add new specific tags only for what they don't cover.`
        : "",
      sourceHint ? `Source: ${sourceHint}.` : "",
      inlineData ? "" : "No image is attached; infer only from the text above and do not invent visual details.",
      `Suggest 5 to 6 specific tags grounded in what is actually visible or described (visual style, medium, typography/layout, material, subject, color mood, or movement). ${tagLangRule}`,
    ].filter(Boolean);

    const parts: Array<Record<string, unknown>> = [{ text: promptLines.join(" ") }];
    if (inlineData) {
      parts.push({ inlineData });
    }

    let lastError = "no attempt";
    for (const attempt of VISION_ATTEMPTS) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${attempt.model}:generateContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              responseMimeType: "application/json",
              responseSchema: RESPONSE_SCHEMA,
              temperature: 0.2,
              maxOutputTokens: 512,
              ...(attempt.thinkingConfig ? { thinkingConfig: attempt.thinkingConfig } : {}),
            },
          }),
          signal: AbortSignal.timeout(15000),
        }
      ).catch(() => null);

      if (!res) {
        lastError = `${attempt.model}: network/timeout`;
        continue;
      }
      if (!res.ok) {
        lastError = `${attempt.model}: HTTP ${res.status}`;
        continue;
      }

      let parsed: { aiSummary?: string; suggestedTags?: string[]; detectedCreator?: string };
      try {
        const json = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = json.candidates?.[0]?.content?.parts?.find((p) => typeof p.text === "string")?.text;
        parsed = JSON.parse(rawText || "");
      } catch {
        lastError = `${attempt.model}: unreadable response`;
        continue;
      }
      const creator = parsed.detectedCreator?.trim() || "";
      return NextResponse.json({
        aiSummary: (parsed.aiSummary || "").trim().slice(0, 1200),
        suggestedTags: normalizeSuggestedTags(parsed.suggestedTags || [], existingTags, 6),
        detectedCreator: creator && !PLACEHOLDER_CREATOR.test(creator) ? creator : undefined,
        model: attempt.model,
      });
    }

    return NextResponse.json({ error: `Vision model unavailable (${lastError}).` }, { status: 502 });
  } catch {
    return NextResponse.json({ error: "Failed to analyze cargo." }, { status: 500 });
  }
}
