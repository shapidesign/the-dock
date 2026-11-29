"use client";

import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import { getFirebaseClient } from "@/lib/firebase/client";
import type { CargoItem, Crate, Person } from "@/lib/types";
import {
  STARTER_CRATES,
  STARTER_ITEMS,
  STARTER_PEOPLE,
} from "@/lib/starter-cargo";

/**
 * ponytail: Native IndexedDB wrapper in 50 lines instead of pulling an IndexedDB library.
 * Keeps full high-res data/blobs locally when signed out, while Cloud Firestore + Storage
 * take over seamlessly when Firebase Auth is active.
 */
const IDB_NAME = "the-dock-harbor-he-v2";
const IDB_VERSION = 1;

interface LocalHarborSnapshot {
  crates: Crate[];
  items: CargoItem[];
  people: Person[];
  seeded: boolean;
}

function openLocalDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("kv")) {
        db.createObjectStore("kv");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet<T>(key: string): Promise<T | undefined> {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("kv", "readonly");
    const req = tx.objectStore("kv").get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("kv", "readwrite");
    tx.objectStore("kv").put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadLocalHarbor(): Promise<LocalHarborSnapshot> {
  try {
    const existing = await idbGet<LocalHarborSnapshot>("harbor");
    if (existing) return existing;
  } catch {
    // Fall back to starter seed
  }
  const initial: LocalHarborSnapshot = {
    crates: STARTER_CRATES,
    items: STARTER_ITEMS,
    people: STARTER_PEOPLE,
    seeded: true,
  };
  await saveLocalHarbor(initial).catch(() => undefined);
  return initial;
}

export async function saveLocalHarbor(snap: LocalHarborSnapshot): Promise<void> {
  await idbSet("harbor", snap);
}

/**
 * Subscribes to `users/{uid}/crates`, `items`, and `people` in Cloud Firestore.
 */
export function subscribeCloudHarbor(
  uid: string,
  callbacks: {
    onCrates: (crates: Crate[]) => void;
    onItems: (items: CargoItem[]) => void;
    onPeople: (people: Person[]) => void;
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
  });
  const unsubItems = onSnapshot(itemsQ, (snap) => {
    callbacks.onItems(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CargoItem, "id">) }))
    );
  });
  const unsubPeople = onSnapshot(peopleQ, (snap) => {
    callbacks.onPeople(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Person, "id">) }))
    );
  });

  return () => {
    unsubCrates();
    unsubItems();
    unsubPeople();
  };
}

function stripId<T extends { id: string }>(obj: T): Omit<T, "id"> {
  const copy = { ...obj } as Record<string, unknown>;
  delete copy.id;
  for (const key of Object.keys(copy)) {
    if (copy[key] === undefined) {
      delete copy[key];
    }
  }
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

export async function deleteCloudItem(uid: string, item: CargoItem): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  if (item.storagePath) {
    await deleteObject(ref(fb.storage, item.storagePath)).catch(() => undefined);
    const thumbPath = item.storagePath.replace(/\/original\.[^/]+$/, "/thumb.webp");
    if (thumbPath !== item.storagePath) {
      await deleteObject(ref(fb.storage, thumbPath)).catch(() => undefined);
    }
  }
  await deleteDoc(doc(fb.db, `users/${uid}/items/${item.id}`));
}

export async function upsertCloudPerson(uid: string, person: Person): Promise<void> {
  const fb = getFirebaseClient();
  if (!fb) return;
  await setDoc(doc(fb.db, `users/${uid}/people/${person.id}`), stripId(person), {
    merge: true,
  });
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
  thumbBlob: Blob;
}): Promise<{
  storagePath: string;
  downloadUrl: string;
  thumbUrl: string;
}> {
  const fb = getFirebaseClient();
  if (!fb) throw new Error("Firebase Storage not configured");

  const ext =
    params.originalFile.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") ||
    "png";
  const storagePath = `users/${params.uid}/cargo/${params.itemId}/original.${ext}`;
  const thumbPath = `users/${params.uid}/cargo/${params.itemId}/thumb.webp`;

  const origRef = ref(fb.storage, storagePath);
  const thumbRef = ref(fb.storage, thumbPath);

  await Promise.all([
    uploadBytes(origRef, params.originalFile, {
      contentType: params.originalFile.type || "image/png",
      customMetadata: { originalName: params.originalFile.name },
    }),
    uploadBytes(thumbRef, params.thumbBlob, { contentType: "image/webp" }),
  ]);

  const [downloadUrl, thumbUrl] = await Promise.all([
    getDownloadURL(origRef),
    getDownloadURL(thumbRef),
  ]);

  return { storagePath, downloadUrl, thumbUrl };
}

/**
 * Triggers a 1-click download of the original untouched image on desktop & mobile browsers.
 */
export async function downloadCargoOriginal(item: CargoItem): Promise<void> {
  const url = item.downloadUrl || item.thumbUrl || item.linkMeta?.previewImage;
  if (!url) return;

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
