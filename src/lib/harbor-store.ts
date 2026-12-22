"use client";

import {
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  getMetadata,
  listAll,
  ref,
  uploadBytes,
} from "firebase/storage";
import { getFirebaseClient } from "@/lib/firebase/client";
import { buildSearchTokens, deterministicFeatureVector, fileBadge } from "@/lib/dock-utils";
import { inferMimeType, isImageFile, thumbStoragePathFor } from "@/lib/image-processing";
import { clampIdea } from "@/lib/export-ideas";
import type { CargoItem, Crate, ExportBin, ExportIdea, Person } from "@/lib/types";

/**
 * Subscribes to `users/{uid}/crates`, `items`, and `people` in Cloud Firestore.
 */
export function subscribeCloudHarbor(
  uid: string,
  callbacks: {
    onCrates: (crates: Crate[]) => void;
    onItems: (items: CargoItem[]) => void;
    onPeople: (people: Person[]) => void;
    onError: (error: Error) => void;
  }
): () => void {
  const fb = getFirebaseClient();
  if (!fb) return () => undefined;

  const cratesQ = query(
    collection(fb.db, `users/${uid}/crates`),
    orderBy("order", "asc")
  );
  const itemsQ = query(
    collection(fb.db, `users/${uid}/items`),
    orderBy("createdAt", "desc")
  );
  const peopleQ = query(
    collection(fb.db, `users/${uid}/people`),
    orderBy("createdAt", "desc")
  );

  const unsubCrates = onSnapshot(cratesQ, (snap) => {
    callbacks.onCrates(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Crate, "id">) }))
    );
  }, callbacks.onError);
  const unsubItems = onSnapshot(itemsQ, (snap) => {
    callbacks.onItems(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CargoItem, "id">) }))
    );
  }, callbacks.onError);
  const unsubPeople = onSnapshot(peopleQ, (snap) => {
    callbacks.onPeople(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Person, "id">) }))
    );
  }, callbacks.onError);

  return () => {
    unsubCrates();
    unsubItems();
    unsubPeople();
  };
}

/** Subscribes to export-department bins and ideas. */
export function subscribeCloudExport(
  uid: string,
  callbacks: {
    onBins: (bins: ExportBin[]) => void;
    onIdeas: (ideas: ExportIdea[]) => void;
    onError: (error: Error) => void;
  }
): () => void {
  const fb = getFirebaseClient();
  if (!fb) return () => undefined;

  const binsQ = query(collection(fb.db, `users/${uid}/exportBins`), orderBy("order", "asc"));
  const ideasQ = query(collection(fb.db, `users/${uid}/exportIdeas`), orderBy("updatedAt", "desc"));

  const unsubBins = onSnapshot(
    binsQ,
    (snap) => {
      callbacks.onBins(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExportBin, "id">) }))
      );
    },
    callbacks.onError
  );
  const unsubIdeas = onSnapshot(
    ideasQ,
    (snap) => {
      callbacks.onIdeas(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExportIdea, "id">) }))
      );
    },
    callbacks.onError
  );

  return () => {
    unsubBins();
    unsubIdeas();
  };
}

function sanitizeFirestoreValue(val: unknown): unknown {
  if (Array.isArray(val)) {
    return val.filter((v) => v !== undefined).map(sanitizeFirestoreValue);
  }
  if (val && typeof val === "object" && Object.getPrototypeOf(val) === Object.prototype) {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        clean[k] = sanitizeFirestoreValue(v);
      }
    }
    return clean;
  }
  return val;
}

function stripId<T extends { id: string }>(obj: T): Omit<T, "id"> {
  const copy = sanitizeFirestoreValue(obj) as Record<string, unknown>;
  delete copy.id;
  return copy as Omit<T, "id">;
}

export async function upsertCloudCrate(uid: string, crate: Crate): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await setDoc(doc(fb.db, `users/${uid}/crates/${crate.id}`), stripId(crate), {
    merge: true,
  });
}

export async function deleteCloudCrate(uid: string, crateId: string): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await deleteDoc(doc(fb.db, `users/${uid}/crates/${crateId}`));
}

export async function upsertCloudItem(uid: string, item: CargoItem): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await setDoc(doc(fb.db, `users/${uid}/items/${item.id}`), stripId(item), {
    merge: true,
  });
}

export async function deleteCargoStoragePaths(paths: ReadonlyArray<string | null | undefined>): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  const targets = new Set<string>();
  for (const p of paths) {
    if (!p) continue;
    targets.add(p);
    const thumb = thumbStoragePathFor(p);
    if (thumb) targets.add(thumb);
  }
  await Promise.all(
    Array.from(targets).map((p) => deleteObject(ref(fb.storage, p)).catch(() => undefined))
  );
}

export async function deleteCloudItem(uid: string, item: CargoItem): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  // Document first: if the tab closes midway, files left behind get recovered on the next
  // visit. The other order left an item on the dock whose images were already gone.
  await deleteDoc(doc(fb.db, `users/${uid}/items/${item.id}`));
  const folder = await listAll(ref(fb.storage, `users/${uid}/cargo/${item.id}`)).catch(() => null);
  await deleteCargoStoragePaths([
    item.storagePath,
    ...(item.extraImages ?? []).map((img) => img.storagePath),
    ...(folder?.items ?? []).map((file) => file.fullPath),
  ]);
}

export async function upsertCloudPerson(uid: string, person: Person): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await setDoc(doc(fb.db, `users/${uid}/people/${person.id}`), stripId(person), {
    merge: true,
  });
}

export async function upsertCloudBin(uid: string, bin: ExportBin): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await setDoc(doc(fb.db, `users/${uid}/exportBins/${bin.id}`), stripId(bin), { merge: true });
}

export async function deleteCloudBin(uid: string, binId: string): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await deleteDoc(doc(fb.db, `users/${uid}/exportBins/${binId}`));
}

export async function upsertCloudIdea(uid: string, idea: ExportIdea): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await setDoc(doc(fb.db, `users/${uid}/exportIdeas/${idea.id}`), stripId(clampIdea(idea)), {
    merge: true,
  });
}

function exportThumbPath(storagePath: string): string | null {
  if (/\/(?:img|vid)-[^/]+\.[^/]+$/.test(storagePath) && !storagePath.endsWith("-thumb.webp")) {
    return storagePath.replace(/\.[^/.]+$/, "-thumb.webp");
  }
  return null;
}

export async function deleteExportStoragePaths(paths: ReadonlyArray<string | null | undefined>): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  const targets = new Set<string>();
  for (const p of paths) {
    if (!p) continue;
    targets.add(p);
    const thumb = exportThumbPath(p);
    if (thumb) targets.add(thumb);
  }
  await Promise.all(
    Array.from(targets).map((p) => deleteObject(ref(fb.storage, p)).catch(() => undefined))
  );
}

export async function deleteCloudIdea(uid: string, idea: ExportIdea): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await deleteExportStoragePaths(idea.attachments.map((att) => att.storagePath));
  await deleteDoc(doc(fb.db, `users/${uid}/exportIdeas/${idea.id}`));
}

/**
 * Uploads an export-department image or video plus an optional WebP poster.
 */
export async function uploadExportAsset(params: {
  uid: string;
  ideaId: string;
  originalFile: File;
  thumbBlob?: Blob | null;
  assetKey: string;
}): Promise<{ storagePath: string; downloadUrl: string; thumbUrl: string | null }> {
  const fb = getFirebaseClient();
  if (!fb) throw new Error("Firebase Storage not configured");

  const ext =
    params.originalFile.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const storagePath = `users/${params.uid}/export/${params.ideaId}/${params.assetKey}.${ext}`;
  const thumbPath = `users/${params.uid}/export/${params.ideaId}/${params.assetKey}-thumb.webp`;
  const origRef = ref(fb.storage, storagePath);
  const thumbRef = ref(fb.storage, thumbPath);
  const resolvedMime = inferMimeType(params.originalFile) || "application/octet-stream";
  const thumbBlob = params.thumbBlob;

  await Promise.all([
    uploadBytes(origRef, params.originalFile, {
      contentType: resolvedMime,
      contentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(params.originalFile.name)}`,
      customMetadata: { originalName: params.originalFile.name },
    }),
    thumbBlob && uploadBytes(thumbRef, thumbBlob, { contentType: "image/webp" }),
  ]);

  const [downloadUrl, thumbUrl] = await Promise.all([
    getDownloadURL(origRef),
    thumbBlob ? getDownloadURL(thumbRef) : null,
  ]);

  return { storagePath, downloadUrl, thumbUrl };
}

export async function deleteCloudPerson(uid: string, personId: string): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await deleteDoc(doc(fb.db, `users/${uid}/people/${personId}`));
}

/**
 * Uploads untouched original file + fast WebP thumbnail to Cloud Storage for Firebase.
 */
export async function uploadCargoAssetsToCloud(params: {
  uid: string;
  itemId: string;
  originalFile: File;
  thumbBlob?: Blob | null;
  assetKey?: string;
}): Promise<{
  storagePath: string;
  downloadUrl: string;
  thumbUrl: string | null;
}> {
  const fb = getFirebaseClient();
  if (!fb) throw new Error("Firebase Storage not configured");

  const ext =
    params.originalFile.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ||
    "bin";
  const base = params.assetKey || "original";
  const storagePath = `users/${params.uid}/cargo/${params.itemId}/${base}.${ext}`;
  const thumbPath = `users/${params.uid}/cargo/${params.itemId}/${
    params.assetKey ? `${params.assetKey}-thumb.webp` : "thumb.webp"
  }`;

  const origRef = ref(fb.storage, storagePath);
  const thumbRef = ref(fb.storage, thumbPath);

  const resolvedMime = inferMimeType(params.originalFile) || "application/octet-stream";
  const thumbBlob = params.thumbBlob;
  await Promise.all([
    uploadBytes(origRef, params.originalFile, {
      contentType: resolvedMime,
      contentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(params.originalFile.name)}`,
      customMetadata: { originalName: params.originalFile.name },
    }),
    thumbBlob && uploadBytes(thumbRef, thumbBlob, { contentType: "image/webp" }),
  ]);

  const [downloadUrl, thumbUrl] = await Promise.all([
    getDownloadURL(origRef),
    thumbBlob ? getDownloadURL(thumbRef) : null,
  ]);

  return { storagePath, downloadUrl, thumbUrl };
}

/**
 * Stores a displayable WebP for an existing item: HEIC thumbs and copies of link and book previews.
 * Every upload gets its own name, because overwriting a file kills the download URLs already saved for it.
 */
export async function uploadCargoThumb(uid: string, itemId: string, thumbBlob: Blob): Promise<string> {
  const fb = getFirebaseClient();
  if (!fb) throw new Error("Firebase Storage not configured");
  const thumbRef = ref(fb.storage, `users/${uid}/cargo/${itemId}/preview-${Date.now().toString(36)}.webp`);
  await uploadBytes(thumbRef, thumbBlob, { contentType: "image/webp" });
  return getDownloadURL(thumbRef);
}

/**
 * Reconciles any cargo files uploaded to Firebase Storage (`users/{uid}/cargo/{itemId}/original.*`)
 * whose Firestore document failed to save earlier, restoring them into `users/{uid}/items`.
 */
export async function recoverOrphanedCargoFromStorage(
  uid: string,
  existingItemIds: ReadonlySet<string>
): Promise<CargoItem[]> {
  const fb = getFirebaseClient();
  if (!fb) return [];

  try {
    const rootListing = await listAll(ref(fb.storage, `users/${uid}/cargo`));
    const missingFolders = rootListing.prefixes.filter((p) => !existingItemIds.has(p.name));
    if (missingFolders.length === 0) return [];

    const recovered: CargoItem[] = [];
    for (const folderRef of missingFolders) {
      try {
        const sub = await listAll(folderRef);
        const origRef = sub.items.find((f) => f.name.startsWith("original."));
        if (!origRef) continue;
        const thumbRef = sub.items.find((f) => f.name === "thumb.webp") ?? null;

        const [meta, downloadUrl, thumbUrl] = await Promise.all([
          getMetadata(origRef),
          getDownloadURL(origRef),
          thumbRef ? getDownloadURL(thumbRef).catch(() => null) : Promise.resolve(null),
        ]);

        const rawName = meta.customMetadata?.originalName || origRef.name;
        const fileName = rawName.slice(0, 280);
        const mimeType = inferMimeType({ type: meta.contentType, name: fileName });
        const isImg = isImageFile({ type: mimeType, name: fileName });
        const title =
          (fileName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "קובץ").slice(0, 280);
        const createdAt = meta.timeCreated ? Date.parse(meta.timeCreated) || Date.now() : Date.now();
        const badgeColor = fileBadge({ fileName, mimeType }).color;

        const item: CargoItem = {
          id: folderRef.name,
          kind: isImg ? "image" : "file",
          title,
          creatorIds: [],
          creatorNames: [],
          sourceUrl: null,
          tags: [],
          crateIds: [],
          storagePath: origRef.fullPath,
          downloadUrl,
          thumbUrl,
          fileName,
          mimeType,
          fileSize: typeof meta.size === "number" ? meta.size : null,
          textExcerpt: null,
          width: null,
          height: null,
          dominantColors: [isImg ? "#6878F6" : badgeColor],
          searchTokens: buildSearchTokens([title, fileName]),
          vectorPreview: deterministicFeatureVector(title, 768),
          createdAt,
          updatedAt: Date.now(),
        };

        await upsertCloudItem(uid, item);
        recovered.push(item);
      } catch {
        // Skip unreadable folder
      }
    }
    return recovered;
  } catch {
    return [];
  }
}

/**
 * Triggers a 1-click download of the original untouched file/image on desktop & mobile browsers.
 */
export async function downloadCargoOriginal(item: CargoItem): Promise<void> {
  const url = item.downloadUrl || item.thumbUrl || item.linkMeta?.previewImage;
  if (!url) return;
  // ponytail: non-image files open straight from Storage (the proxy is capped at Vercel's 4.5 MB response limit)
  if (item.kind === "file") {
    window.open(url, "_blank", "noopener");
    return;
  }

  const baseName =
    item.fileName ||
    `${item.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "dock-cargo"}`;

  if (url.startsWith("data:") || url.startsWith("blob:")) {
    const res = await fetch(url);
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    const ext = blob.type.includes("svg")
      ? "svg"
      : blob.type.includes("webp")
      ? "webp"
      : blob.type.includes("jpeg")
      ? "jpg"
      : "png";
    a.download = baseName.includes(".") ? baseName : `${baseName}.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return;
  }

  const proxyUrl = `/api/download?url=${encodeURIComponent(
    url
  )}&filename=${encodeURIComponent(baseName)}`;
  const a = document.createElement("a");
  a.href = proxyUrl;
  a.download = baseName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Shift log stows per day at `users/{uid}/meta/shiftLog`. Until the Firestore rules that allow
 * this doc are deployed, reads and writes are refused and the app keeps the local count only.
 */
export function subscribeShiftLog(
  uid: string,
  onDays: (days: Record<string, number>) => void,
  onError: () => void
): () => void {
  const fb = getFirebaseClient();
  if (!fb) return () => undefined;
  return onSnapshot(
    doc(fb.db, `users/${uid}/meta/shiftLog`),
    (snap) => {
      const days = (snap.data()?.days ?? {}) as Record<string, unknown>;
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(days)) if (typeof v === "number" && v > 0) clean[k] = v;
      onDays(clean);
    },
    onError
  );
}

export async function bumpCloudStows(uid: string, key: string, by: number): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await setDoc(
    doc(fb.db, `users/${uid}/meta/shiftLog`),
    { days: { [key]: increment(by) }, updatedAt: Date.now() },
    { merge: true }
  );
}
