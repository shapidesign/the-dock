import { NextRequest, NextResponse } from "next/server";
import { getFirebaseAdmin } from "@/lib/firebase/admin";

/**
 * Executes native Cloud Firestore Vector Search (`findNearest` COSINE on `embedding`)
 * scoped strictly to the authenticated owner's `users/{uid}/items` collection.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return NextResponse.json({ ids: [], source: "client-fallback" });
  }

  const admin = getFirebaseAdmin();
  if (!admin) {
    return NextResponse.json({ ids: [], source: "client-fallback" });
  }

  try {
    const uid = await admin.verifyIdToken(authHeader.slice(7));
    if (!uid) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await req.json()) as {
      queryVector?: number[];
      limit?: number;
      excludeId?: string;
    };

    if (!Array.isArray(body.queryVector) || body.queryVector.length !== 768) {
      return NextResponse.json({ ids: [], source: "invalid-vector" });
    }

    const itemsCol = admin.db.collection(`users/${uid}/items`);
    const vectorQuery = itemsCol.findNearest({
      vectorField: "embedding",
      queryVector: body.queryVector,
      limit: Math.min(24, (body.limit ?? 12) + 1),
      distanceMeasure: "COSINE",
      distanceResultField: "distance",
    });

    const snap = await vectorQuery.get();
    const ids = snap.docs
      .map((d) => d.id)
      .filter((id) => id !== body.excludeId)
      .slice(0, body.limit ?? 12);

    return NextResponse.json({ ids, source: "firestore-findNearest" });
  } catch {
    // While Firestore builds the composite vector index, client hybrid ranking handles it seamlessly
    return NextResponse.json({ ids: [], source: "index-building-fallback" });
  }
}
