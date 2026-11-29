import { NextRequest, NextResponse } from "next/server";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { deterministicFeatureVector } from "@/lib/dock-utils";

/**
 * Generates a 768-dimension semantic vector via Gemini `gemini-embedding-001`
 * (falling back deterministically when GEMINI_API_KEY is not yet configured)
 * and persists `FieldValue.vector(values)` on `users/{uid}/items/{itemId}` when authenticated.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { text?: string; itemId?: string };
    const text = (body.text || "").trim().slice(0, 6000);
    if (!text) {
      return NextResponse.json({ vector: deterministicFeatureVector("", 768) });
    }

    let vector: number[] | null = null;
    const geminiKey = process.env.GEMINI_API_KEY;

    if (geminiKey) {
      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent?key=${encodeURIComponent(
          geminiKey
        )}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "models/gemini-embedding-001",
            content: { parts: [{ text }] },
            outputDimensionality: 768,
          }),
        }
      );

      if (geminiRes.ok) {
        const json = (await geminiRes.json()) as {
          embedding?: { values?: number[] };
        };
        if (json.embedding?.values?.length === 768) {
          vector = json.embedding.values;
        }
      }
    }

    if (!vector) {
      vector = deterministicFeatureVector(text, 768);
    }

    // Persist native Firestore VectorValue when Firebase Admin + Bearer ID token are active
    const authHeader = req.headers.get("authorization");
    if (body.itemId && authHeader?.startsWith("Bearer ")) {
      const admin = getFirebaseAdmin();
      if (admin) {
        const uid = await admin.verifyIdToken(authHeader.slice(7));
        if (uid) {
          await admin.db
            .doc(`users/${uid}/items/${body.itemId}`)
            .set(
              {
                embedding: admin.toVector(vector),
                vectorPreview: vector,
                updatedAt: Date.now(),
              },
              { merge: true }
            )
            .catch(() => undefined);
        }
      }
    }

    return NextResponse.json({
      vector,
      source: geminiKey ? "gemini-embedding-001" : "deterministic-768d",
    });
  } catch {
    return NextResponse.json(
      { vector: deterministicFeatureVector("", 768), source: "fallback" },
      { status: 200 }
    );
  }
}
