"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Waves, X } from "lucide-react";
import {
  SIGNAL_COLOR_KEYS,
  type AdvancedSearchFilters,
  type CargoImage,
  type CargoItem,
  type CargoKind,
  type CargoLocation,
  type Crate,
  type DockShapeKey,
  type ExportBin,
  type ExportBinKind,
  type ExportIdea,
  type Person,
  type SignalColorKey,
} from "@/lib/types";
import {
  UNIT_DESTROY_MS,
  buildSearchTokens,
  canHoldChildren,
  deterministicFeatureVector,
  dissolveCrate,
  fileBadge,
  filterAndRankCargo,
  getCrateDepth,
  getCratePath,
  getUnitDestroyKind,
  normalizeSuggestedTags,
  normalizeTag,
  rankSuggestedTags,
  scoreCargoProximity,
  countLabel,
  parseSharedCargo,
  truncateSmart,
} from "@/lib/dock-utils";
import { playUnitDestroy } from "@/lib/harbor-sound";
import { trackCargoViewport } from "@/lib/cargo-viewport";
import { MAX_UPLOAD_BYTES, inferMimeType, isHeicLike, isImageFile, previewFile, processImageOnClient, remotePreviewsToStore } from "@/lib/image-processing";
import { fetchFreshPreview, postponePreviewCopy, previewCopyDue } from "@/lib/preview-copy";
import { exportId } from "@/lib/export-ideas";
import { getFirebaseClient, isFirebaseConfigured } from "@/lib/firebase/client";
import { analyzeCargoWithFirebaseAI, computeCargoEmbedding, fetchImageBlob } from "@/lib/ai/visionAndVectors";
import {
  deleteCargoStoragePaths,
  deleteCloudBin,
  deleteCloudCrate,
  deleteCloudIdea,
  deleteCloudItem,
  deleteCloudPerson,
  deleteExportStoragePaths,
  downloadCargoOriginal,
  recoverOrphanedCargoFromStorage,
  subscribeCloudExport,
  subscribeCloudHarbor,
  uploadCargoAssetsToCloud,
  uploadCargoThumb,
  uploadExportAsset,
  upsertCloudBin,
  upsertCloudCrate,
  upsertCloudIdea,
  upsertCloudItem,
  upsertCloudPerson,
} from "@/lib/harbor-store";
import { useGlobalCargoIntake } from "@/hooks/useGlobalCargoIntake";
import { albumSourceOf, type AlbumImage, type AlbumListing } from "@/lib/album-links";
import { useModalDialog } from "@/hooks/useModalDialog";
import { useSceneMode } from "@/lib/scene-pref";
import { ContainerShipSvg, DOCK_SHAPE_KEYS } from "@/components/shapes/DockShapes";
import { GantryCraneDropzone } from "@/components/dock/GantryCraneDropzone";
import { CargoInspectorSheet } from "@/components/cargo/CargoInspectorSheet";
import { LoadCargoSheet } from "@/components/cargo/LoadCargoSheet";
import { CrewRosterView } from "@/components/cargo/CrewRosterView";
import { WorldPortsView } from "@/components/cargo/WorldPortsView";
import { StowToCrateModal } from "@/components/cargo/StowToCrateModal";
import { aggregateWorldPorts } from "@/lib/world-atlas";
import { AdvancedFilterDrawer } from "@/components/search/AdvancedFilterBar";
import { HarborSkyline, HarborWater, type TruckArrival } from "@/components/harbor/HarborScene";
import { HarborEasterEggs } from "@/components/harbor/HarborEasterEggs";
import { HarborHud } from "@/components/harbor/HarborHud";
import { CARGO_MIME } from "@/components/harbor/CargoUnits";
import { DockStage } from "@/components/harbor/DockStage";
import { CLOSE_MS, MOTION } from "@/components/harbor/motion";
import { ExportDeck } from "@/components/export/ExportDeck";
import { WashDeck } from "@/components/harbor/WashDeck";
import { ShiftChip, ShiftPanel } from "@/components/harbor/ShiftLog";
import { useShiftLog } from "@/hooks/useShiftLog";

const INITIAL_FILTERS: AdvancedSearchFilters = {
  query: "",
  kinds: [],
  crateId: null,
  includeSubcrates: true,
  creatorName: null,
  location: null,
  tags: [],
  tagMatchMode: "all",
  colorFamily: null,
  dateRange: "all",
  proximityAnchorId: null,
  semanticMode: false,
};

interface ToastMessage {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const newId = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const readParam = (key: string) =>
  typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get(key);
const readAt = () => readParam("at");
/** A share from another app (/add?url=…&text=…), read once before the URL is cleaned */
const readSharedCargo = () => {
  if (typeof window === "undefined" || window.location.pathname.replace(/\/$/, "") !== "/add") return null;
  const params = new URLSearchParams(window.location.search);
  // Photos can't ride in a URL: the Shortcut copies them and the page pastes them in one tap
  if (params.get("paste")) return { kind: "paste" as const };
  return parseSharedCargo({ url: params.get("url"), text: params.get("text"), title: params.get("title") });
};
type AppDeck = "harbor" | "export" | "wash";
const readDeck = (): AppDeck => {
  const deck = readParam("deck");
  return deck === "export" || deck === "wash" ? deck : "harbor";
};

function writeExportSearch(bin: string | null, idea: string | null, mode: "push" | "replace") {
  const params = new URLSearchParams();
  params.set("deck", "export");
  if (bin) params.set("bin", bin);
  if (idea) params.set("idea", idea);
  const url = `?${params.toString()}`;
  if (window.location.search === url) return;
  if (mode === "push") window.history.pushState(null, "", url);
  else window.history.replaceState(null, "", url);
}

/** Ids that appeared after the first snapshot, cleared after `ttl`. */
function useFreshIds(ids: string[], ready: boolean, ttl: number, onAdded?: (added: string[]) => void) {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    if (!ready) return;
    if (!seen.current) {
      seen.current = new Set(ids);
      return;
    }
    const added = ids.filter((id) => !seen.current!.has(id));
    if (added.length === 0) return;
    added.forEach((id) => seen.current!.add(id));
    onAdded?.(added);
    setFresh((prev) => new Set([...prev, ...added]));
    window.setTimeout(() => {
      setFresh((prev) => {
        const next = new Set(prev);
        added.forEach((id) => next.delete(id));
        return next;
      });
    }, ttl);
  }, [ids, onAdded, ready, ttl]);

  return fresh;
}

export function HarborApp() {
  const [crates, setCrates] = useState<Crate[]>([]);
  const [items, setItems] = useState<CargoItem[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const itemsRef = useRef<CargoItem[]>(items);
  const peopleRef = useRef<Person[]>(people);
  useEffect(() => {
    itemsRef.current = items;
    peopleRef.current = people;
  }, [items, people]);
  // Deletes wait out the undo window before touching the cloud
  const pendingDeletes = useRef(new Map<string, { item: CargoItem; timer: number }>());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(() => !isFirebaseConfigured);
  const [cloudReady, setCloudReady] = useState(false);
  const [cratesReady, setCratesReady] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  const [currentId, setCurrentId] = useState<string | null>(readAt);
  const [deck, setDeck] = useState<AppDeck>(readDeck);
  const [exportBins, setExportBins] = useState<ExportBin[]>([]);
  const [exportIdeas, setExportIdeas] = useState<ExportIdea[]>([]);
  const [exportReady, setExportReady] = useState(false);
  const [exportBinId, setExportBinId] = useState<string | null>(readParam("bin"));
  const [exportIdeaId, setExportIdeaId] = useState<string | null>(readParam("idea"));
  const exportBinRef = useRef<string | null>(exportBinId);
  const exportIdeaRef = useRef<string | null>(exportIdeaId);
  const pendingExportIds = useRef({ bins: new Set<string>(), ideas: new Set<string>() });
  useEffect(() => {
    exportBinRef.current = exportBinId;
    exportIdeaRef.current = exportIdeaId;
  }, [exportBinId, exportIdeaId]);
  const [closing, setClosing] = useState(false);
  const [returningId, setReturningId] = useState<string | null>(null);
  const [doomedCrateIds, setDoomedCrateIds] = useState<Set<string>>(() => new Set());
  const doomedRef = useRef<Set<string>>(new Set());
  const cratesRef = useRef<Crate[]>(crates);
  useEffect(() => {
    cratesRef.current = crates;
  }, [crates]);
  const navToken = useRef(0);

  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [editingCrateId, setEditingCrateId] = useState<string | null>(null);
  const [stowTargetId, setStowTargetId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [overOcean, setOverOcean] = useState(false);
  const [loadOpen, setLoadOpen] = useState(false);
  // Crew and World Ports are destinations with their own URL (?view=), so back closes them
  const [worldOpen, setWorldOpen] = useState(() => readParam("view") === "world");
  const [crewOpen, setCrewOpen] = useState(() => readParam("view") === "crew");
  const scene = useSceneMode();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [filters, setFilters] = useState<AdvancedSearchFilters>(INITIAL_FILTERS);
  const [queryVector, setQueryVector] = useState<number[] | undefined>(undefined);
  const [cloudProximity, setCloudProximity] = useState<{ query: string; ids: string[] } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [arrivals, setArrivals] = useState<string[]>([]);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const openView = useCallback((view: "world" | "crew") => {
    const params = new URLSearchParams(window.location.search);
    params.set("view", view);
    window.history.pushState({ dockView: view }, "", `?${params.toString()}`);
    setWorldOpen(view === "world");
    setCrewOpen(view === "crew");
  }, []);
  const closeView = useCallback(() => {
    setWorldOpen(false);
    setCrewOpen(false);
    if (!readParam("view")) return;
    if (window.history.state?.dockView) {
      window.history.back();
    } else {
      const params = new URLSearchParams(window.location.search);
      params.delete("view");
      const q = params.toString();
      window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname);
    }
  }, []);
  const worldRef = useModalDialog<HTMLDivElement>(worldOpen, closeView);
  const crewRef = useModalDialog<HTMLDivElement>(crewOpen, closeView);
  const confirmRef = useModalDialog<HTMLDivElement>(confirmDeleteId !== null, () => setConfirmDeleteId(null));
  const cargoDialogOpen = loadOpen || inspectedId !== null || stowTargetId !== null;

  const pushToast = useCallback((text: string, action?: ToastMessage["action"], ttl = 5000) => {
    const id = Date.now();
    setToast({ id, text, action });
    window.setTimeout(() => setToast((t) => (t?.id === id ? null : t)), ttl);
  }, []);

  const [shiftOpen, setShiftOpen] = useState(false);
  const shift = useShiftLog({
    uid: user?.uid ?? null,
    items,
    ideas: exportIdeas,
    ready: cloudReady && exportReady,
    notify: pushToast,
  });
  const { recordStows } = shift;

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!cargoDialogOpen || !viewport) return;
    return trackCargoViewport(viewport, document.documentElement.style);
  }, [cargoDialogOpen]);

  const failed = useCallback(() => pushToast("השמירה לענן נכשלה"), [pushToast]);

  // Auth
  useEffect(() => {
    const fb = getFirebaseClient();
    if (!fb) return;
    return onAuthStateChanged(fb.auth, (next) => {
      const owner = process.env.NEXT_PUBLIC_OWNER_EMAIL?.trim().toLowerCase();
      if (next && owner && next.email?.toLowerCase() !== owner) {
        void signOut(fb.auth);
        pushToast("החשבון הזה לא מורשה");
        setUser(null);
      } else {
        setUser(next);
      }
      setAuthReady(true);
    });
  }, [pushToast]);

  const currentRef = useRef<string | null>(currentId);
  const setCurrent = useCallback((id: string | null) => {
    currentRef.current = id;
    setCurrentId(id);
  }, []);

  const recoveredUidRef = useRef<string | null>(null);
  const heicThumbStarted = useRef(new Set<string>());
  const previewCopyStarted = useRef(new Set<string>());

  // Live Firestore
  useEffect(() => {
    if (!user) return;
    return subscribeCloudHarbor(user.uid, {
      onCrates: (next) => {
        setCrates(next);
        setCratesReady(true);
        // Drop a stale ?at= (deleted here or on another device)
        if (currentRef.current && !next.some((c) => c.id === currentRef.current)) {
          window.history.replaceState(null, "", window.location.pathname);
          setCurrent(null);
        }
      },
      onItems: (next) => {
        // Hide items still inside their undo window
        setItems(pendingDeletes.current.size ? next.filter((i) => !pendingDeletes.current.has(i.id)) : next);
        setCloudReady(true);
        if (recoveredUidRef.current !== user.uid) {
          recoveredUidRef.current = user.uid;
          void recoverOrphanedCargoFromStorage(user.uid, new Set(next.map((i) => i.id))).then(
            (restored) => {
              if (restored.length > 0) {
                pushToast(
                  restored.length === 1
                    ? `שוחזר: ${truncateSmart(restored[0].title, 26)}`
                    : `שוחזרו ${restored.length} קבצים מהאחסון`
                );
              }
            }
          );
        }
      },
      onPeople: setPeople,
      onError: (err) => setCloudError(err.message),
    });
  }, [pushToast, setCurrent, user]);

  useEffect(() => {
    if (!user) return;
    return subscribeCloudExport(user.uid, {
      onBins: (next) => {
        setExportBins((prev) => {
          const ids = new Set(next.map((bin) => bin.id));
          const pending = prev.filter((bin) => pendingExportIds.current.bins.has(bin.id) && !ids.has(bin.id));
          for (const bin of next) pendingExportIds.current.bins.delete(bin.id);
          return [...next, ...pending];
        });
      },
      onIdeas: (next) => {
        setExportIdeas((prev) => {
          const ids = new Set(next.map((idea) => idea.id));
          const pending = prev.filter((idea) => pendingExportIds.current.ideas.has(idea.id) && !ids.has(idea.id));
          for (const idea of next) pendingExportIds.current.ideas.delete(idea.id);
          return [...pending, ...next];
        });
        setExportReady(true);
      },
      onError: (err) => setCloudError(err.message),
    });
  }, [user]);

  // HEIC originals can't be drawn; backfill a WebP thumb two at a time.
  useEffect(() => {
    if (!user) return;
    const queue = items.filter(
      (item) =>
        item.kind === "image" &&
        !item.thumbUrl &&
        item.downloadUrl &&
        isHeicLike({ type: item.mimeType, name: item.fileName }) &&
        !heicThumbStarted.current.has(item.id)
    );
    for (const item of queue) heicThumbStarted.current.add(item.id);
    let active = 0;
    const pump = () => {
      while (active < 2 && queue.length > 0) {
        const item = queue.shift();
        const downloadUrl = item?.downloadUrl;
        if (!item || !downloadUrl) continue;
        active += 1;
        void (async () => {
          const blob = await fetchImageBlob(downloadUrl);
          if (!blob) throw new Error("fetch");
          const file = new File([blob], item.fileName || "photo.heic", {
            type: item.mimeType || "image/heic",
          });
          const { image } = await previewFile(file);
          if (!image) throw new Error("preview");
          const thumbUrl = await uploadCargoThumb(user.uid, item.id, image.thumbBlob);
          setItems((prev) => {
            const latest = prev.find((x) => x.id === item.id);
            if (!latest || latest.thumbUrl) return prev;
            const next = {
              ...latest,
              thumbUrl,
              width: image.width,
              height: image.height,
              dominantColors: image.dominantColors.length ? image.dominantColors : latest.dominantColors,
              updatedAt: Date.now(),
            };
            void upsertCloudItem(user.uid, next).catch(() => undefined);
            return prev.map((x) => (x.id === item.id ? next : x));
          });
        })()
          .catch(() => {
            heicThumbStarted.current.delete(item.id);
          })
          .finally(() => {
            active -= 1;
            pump();
          });
      }
    };
    pump();
  }, [items, user]);

  // Link and book previews live on other sites, whose image URLs expire (Instagram, TikTok) or get
  // blocked. Keep our own copy, two at a time; a dead URL is looked up again from the page itself.
  useEffect(() => {
    if (!user) return;
    const queue = items.filter(
      (item) =>
        !previewCopyStarted.current.has(item.id) &&
        remotePreviewsToStore(item).length > 0 &&
        previewCopyDue(item.id)
    );
    for (const item of queue) previewCopyStarted.current.add(item.id);
    const load = async (url: string) => {
      const blob = await fetchImageBlob(url);
      return blob ? await processImageOnClient(blob).catch(() => null) : null;
    };
    const copyPreview = async (item: CargoItem) => {
      const known = remotePreviewsToStore(item);
      let image = null;
      for (const url of known) {
        image = await load(url);
        if (image) break;
      }
      if (!image && item.kind === "link" && item.sourceUrl) {
        const fresh = await fetchFreshPreview(item.sourceUrl);
        if (fresh && !known.includes(fresh)) image = await load(fresh);
      }
      if (!image) throw new Error("preview");
      const thumbUrl = await uploadCargoThumb(user.uid, item.id, image.thumbBlob);
      const latest = itemsRef.current.find((x) => x.id === item.id);
      if (!latest || remotePreviewsToStore(latest).length === 0) return;
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, thumbUrl } : x)));
      await upsertCloudItem(user.uid, { ...latest, thumbUrl });
    };
    const worker = async () => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        await copyPreview(item).catch(() => postponePreviewCopy(item.id));
      }
    };
    void worker();
    void worker();
  }, [items, user]);

  // URL <-> current unit

  const navigate = useCallback(
    async (target: string | null, opts: { push?: boolean } = {}) => {
      const push = opts.push ?? true;
      const token = ++navToken.current;
      const from = currentRef.current;
      if (from === target) return;
      const commit = (id: string | null) => {
        setCurrent(id);
        if (push) {
          window.history.pushState(null, "", id ? `?at=${encodeURIComponent(id)}` : window.location.pathname);
        }
      };
      const fromPath = from ? getCratePath(crates, from).map((c) => c.id) : [];
      const targetIdx = target === null ? -1 : fromPath.indexOf(target);
      const isAncestor = from !== null && (target === null || targetIdx >= 0);
      if (!isAncestor) {
        setClosing(false);
        setReturningId(null);
        commit(target);
        return;
      }
      // Close each level in turn: doors shut, then the unit shrinks back into its parent.
      const steps = fromPath.slice(targetIdx + 1).reverse();
      for (let i = 0; i < steps.length; i++) {
        setClosing(true);
        await sleep(CLOSE_MS);
        if (navToken.current !== token) return;
        const last = i === steps.length - 1;
        const parent = last ? target : steps[i + 1];
        setClosing(false);
        setReturningId(steps[i]);
        if (last) commit(parent);
        else setCurrent(parent);
        if (!last) {
          await sleep(420);
          if (navToken.current !== token) return;
        }
      }
    },
    [crates, setCurrent]
  );

  useEffect(() => {
    const onPop = () => {
      setWorldOpen(readParam("view") === "world");
      setCrewOpen(readParam("view") === "crew");
      const nextDeck = readDeck();
      if (nextDeck === "export") {
        setDeck("export");
        setExportBinId(readParam("bin"));
        setExportIdeaId(readParam("idea"));
        return;
      }
      if (nextDeck === "wash") {
        setDeck("wash");
        return;
      }
      setDeck("harbor");
      void navigate(readAt(), { push: false });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [navigate]);

  // New arrivals (local or from another device)
  const itemIds = useMemo(() => items.map((i) => i.id), [items]);
  const crateIds = useMemo(() => crates.map((c) => c.id), [crates]);
  const queueTrucks = useCallback((added: string[]) => {
    setArrivals((a) => [...a, ...added.filter((id) => !a.includes(id)).slice(0, 8)]);
  }, []);
  const newItemIds = useFreshIds(itemIds, cloudReady, 4500, queueTrucks);
  // Long enough for a ship to wait out a new pier's construction, then sail in and moor
  const arrivingCrateIds = useFreshIds(crateIds, cratesReady, 5600);

  // Semantic query embedding
  useEffect(() => {
    const trimmed = filters.query.trim();
    if (!filters.semanticMode || trimmed.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const vec = await computeCargoEmbedding({ text: trimmed, idToken });
      if (cancelled) return;
      setQueryVector(vec);
      if (!idToken) return;
      const res = await fetch("/api/proximity", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({ queryVector: vec, limit: 16 }),
      }).catch(() => null);
      if (res?.ok && !cancelled) {
        const data = (await res.json()) as { ids?: string[] };
        if (data.ids?.length) setCloudProximity({ query: trimmed, ids: data.ids });
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [filters.query, filters.semanticMode, user]);

  /* ------------------------------ mutators ------------------------------ */

  const persistItem = useCallback(
    async (item: CargoItem): Promise<boolean> => {
      // Leaving "unsorted" for a crate is finished work: count it in the shift log
      const before = itemsRef.current.find((x) => x.id === item.id);
      if (before && before.crateIds.length === 0 && item.crateIds.length > 0) recordStows(1);
      setItems((prev) => {
        const idx = prev.findIndex((x) => x.id === item.id);
        if (idx < 0) return [item, ...prev];
        const copy = [...prev];
        copy[idx] = item;
        return copy;
      });
      if (!user) return true;
      try {
        await upsertCloudItem(user.uid, item);
        return true;
      } catch {
        failed();
        return false;
      }
    },
    [failed, recordStows, user]
  );

  const UNDO_MS = 6000;

  const commitDelete = useCallback(
    (id: string) => {
      const pending = pendingDeletes.current.get(id);
      if (!pending) return;
      window.clearTimeout(pending.timer);
      pendingDeletes.current.delete(id);
      if (user) void deleteCloudItem(user.uid, pending.item).catch(failed);
    },
    [failed, user]
  );

  useEffect(() => {
    // Best effort: a tab closed inside the undo window still finishes its deletes
    const flush = () => [...pendingDeletes.current.keys()].forEach(commitDelete);
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [commitDelete]);

  const deleteWithUndo = useCallback(
    (doomed: CargoItem[]) => {
      if (doomed.length === 0) return;
      const ids = new Set(doomed.map((i) => i.id));
      setItems((prev) => prev.filter((x) => !ids.has(x.id)));
      setInspectedId((id) => (id && ids.has(id) ? null : id));
      for (const item of doomed) {
        const timer = window.setTimeout(() => commitDelete(item.id), UNDO_MS);
        pendingDeletes.current.set(item.id, { item, timer });
      }
      pushToast(
        doomed.length === 1 ? `נמחק: ${truncateSmart(doomed[0].title, 28)}` : `נמחקו ${countLabel(doomed.length, "פריט", "פריטים")}`,
        {
          label: "בטל",
          run: () => {
            const restored: CargoItem[] = [];
            for (const item of doomed) {
              const pending = pendingDeletes.current.get(item.id);
              if (!pending) continue;
              window.clearTimeout(pending.timer);
              pendingDeletes.current.delete(item.id);
              restored.push(item);
            }
            if (restored.length) setItems((prev) => [...restored, ...prev.filter((x) => !ids.has(x.id))]);
          },
        },
        UNDO_MS
      );
    },
    [commitDelete, pushToast]
  );

  const removeItem = useCallback(async (item: CargoItem) => deleteWithUndo([item]), [deleteWithUndo]);

  const handleDeleteItems = useCallback(
    async (ids: string[]) => deleteWithUndo(items.filter((i) => ids.includes(i.id))),
    [deleteWithUndo, items]
  );

  const handleCreateCrate = useCallback(
    async (input: { name: string; color: SignalColorKey; shape?: DockShapeKey }) => {
      if (!user || !canHoldChildren(crates, currentId)) return;
      const now = Date.now();
      const crate: Crate = {
        id: newId("crate"),
        name: input.name,
        parentId: currentId,
        color: input.color,
        shape: input.shape ?? DOCK_SHAPE_KEYS[crates.length % DOCK_SHAPE_KEYS.length],
        order: crates.length,
        createdAt: now,
        updatedAt: now,
      };
      setCrates((prev) => [...prev, crate]);
      await upsertCloudCrate(user.uid, crate).catch(failed);
    },
    [crates, currentId, failed, user]
  );

  const handleUpdateCrate = useCallback(
    async (crate: Crate) => {
      setCrates((prev) => prev.map((c) => (c.id === crate.id ? crate : c)));
      if (user) await upsertCloudCrate(user.uid, crate).catch(failed);
    },
    [failed, user]
  );

  const handleDeleteCrate = useCallback(
    async (crateId: string) => {
      if (doomedRef.current.has(crateId)) return;
      const target = crates.find((c) => c.id === crateId);
      if (!target || !user) return;
      const depth = getCrateDepth(crates, crateId);
      const destroyKind = getUnitDestroyKind(depth);
      const prevChildIds = crates.filter((c) => c.parentId === crateId).map((c) => c.id);
      const prevItemMap = new Map(
        items.filter((i) => i.crateIds.includes(crateId)).map((i) => [i.id, i.crateIds])
      );

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const wasInside = currentRef.current !== (target.parentId ?? null);
      if (wasInside) {
        await navigate(target.parentId);
        if (!reduced) await sleep(420);
      }

      doomedRef.current.add(crateId);
      setReturningId((r) => (r === crateId ? null : r));
      playUnitDestroy(destroyKind);
      if (!reduced) {
        setDoomedCrateIds((prev) => new Set(prev).add(crateId));
        await sleep(UNIT_DESTROY_MS[destroyKind]);
      }
      doomedRef.current.delete(crateId);
      setDoomedCrateIds((prev) => {
        if (!prev.has(crateId)) return prev;
        const next = new Set(prev);
        next.delete(crateId);
        return next;
      });

      const now = Date.now();
      const { nextCrates, nextItems, movedCrates, movedItems } = dissolveCrate(
        cratesRef.current,
        itemsRef.current,
        crateId,
        now
      );
      setCrates(nextCrates);
      setItems(nextItems);

      const verb = { sink: "טבעה", smash: "נמעכה", explode: "פוצץ", rip: "נקרעה" }[destroyKind];
      pushToast(`${verb}: ${truncateSmart(target.name, 26)}`, {
        label: "בטל",
        run: () => {
          const restoredAt = Date.now();
          const restoredTarget = { ...target, updatedAt: restoredAt };
          const childSet = new Set(prevChildIds);
          const restoredChildren: Crate[] = [];
          setCrates((prev) => {
            const mapped = prev.map((c) => {
              if (!childSet.has(c.id)) return c;
              const back = { ...c, parentId: target.id, updatedAt: restoredAt };
              restoredChildren.push(back);
              return back;
            });
            return prev.some((c) => c.id === target.id) ? mapped : [...mapped, restoredTarget];
          });
          const restoredItems: CargoItem[] = [];
          setItems((prev) =>
            prev.map((i) => {
              const orig = prevItemMap.get(i.id);
              if (!orig) return i;
              const back = { ...i, crateIds: orig, updatedAt: restoredAt };
              restoredItems.push(back);
              return back;
            })
          );
          void Promise.all([
            upsertCloudCrate(user.uid, restoredTarget),
            ...restoredChildren.map((c) => upsertCloudCrate(user.uid, c)),
            ...restoredItems.map((i) => upsertCloudItem(user.uid, i)),
          ]).catch(failed);
        },
      });

      await Promise.all([
        deleteCloudCrate(user.uid, crateId),
        ...movedCrates.map((c) => upsertCloudCrate(user.uid, c)),
        ...movedItems.map((i) => upsertCloudItem(user.uid, i)),
      ]).catch(failed);
    },
    [crates, failed, items, navigate, pushToast, user]
  );

  const handleStow = useCallback(
    async (cargoId: string, crateId: string) => {
      const item = items.find((i) => i.id === cargoId);
      if (!item || item.crateIds.includes(crateId)) return;
      // Drag = move out of the area it was dragged from; keeping both is done in the item editor
      const kept = item.crateIds.filter((id) => id !== currentId);
      await persistItem({ ...item, crateIds: [...kept, crateId], updatedAt: Date.now() });
    },
    [currentId, items, persistItem]
  );

  const handleToggleCrateForItem = useCallback(
    async (item: CargoItem, crateId: string) => {
      const has = item.crateIds.includes(crateId);
      await persistItem({
        ...item,
        crateIds: has ? item.crateIds.filter((id) => id !== crateId) : [...item.crateIds, crateId],
        updatedAt: Date.now(),
      });
    },
    [persistItem]
  );

  // ponytail: one shared location-removal path for both the parcel X button and ocean drag-drop.
  const handleRemoveFromCurrentLocation = useCallback(
    async (item: CargoItem) => {
      if (currentId && item.crateIds.includes(currentId) && item.crateIds.length > 1) {
        const crateName = crates.find((c) => c.id === currentId)?.name;
        await persistItem({
          ...item,
          crateIds: item.crateIds.filter((id) => id !== currentId),
          updatedAt: Date.now(),
        });
        pushToast(
          crateName
            ? `הוסר מ־${truncateSmart(crateName, 20)}`
            : `הוסר ממיקום זה: ${truncateSmart(item.title, 22)}`
        );
        return;
      }
      // Only location (either 1 crate or loose on the quay) -> ask before deleting
      setConfirmDeleteId(item.id);
    },
    [crates, currentId, persistItem, pushToast]
  );

  // Dragging a parcel onto the surrounding ocean removes it from the dock
  useEffect(() => {
    const isOceanTarget = (target: EventTarget | null) =>
      target instanceof Element && !target.closest("[data-dock-surface]");

    const hasCargo = (e: DragEvent) =>
      Boolean(e.dataTransfer && Array.from(e.dataTransfer.types).includes(CARGO_MIME));

    const onDragOver = (e: DragEvent) => {
      if (!hasCargo(e)) return;
      if (isOceanTarget(e.target)) {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
        setOverOcean(true);
      } else {
        setOverOcean(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!hasCargo(e)) return;
      setOverOcean(false);
      if (!isOceanTarget(e.target)) return;
      const id = e.dataTransfer?.getData(CARGO_MIME);
      if (!id) return;
      e.preventDefault();
      const target = items.find((i) => i.id === id);
      if (target) void handleRemoveFromCurrentLocation(target);
    };

    const clearOcean = () => setOverOcean(false);

    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    window.addEventListener("dragend", clearOcean);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("dragend", clearOcean);
    };
  }, [handleRemoveFromCurrentLocation, items]);

  const enrichItemInBackground = useCallback(
    async (
      baseItem: CargoItem,
      imageBlob?: Blob | null,
      opts?: { vision?: boolean }
    ): Promise<string[] | { error: string } | null> => {
      const runVision = opts?.vision !== false;
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const imageUrl =
        baseItem.thumbUrl ||
        (baseItem.kind === "image" ? baseItem.downloadUrl : null) ||
        baseItem.linkMeta?.previewImage ||
        baseItem.bookMeta?.coverUrl ||
        null;
      const textContext =
        [
          baseItem.quoteText,
          baseItem.notes,
          baseItem.textExcerpt,
          baseItem.linkMeta?.siteName,
          baseItem.linkMeta?.excerpt,
          baseItem.bookMeta?.author,
        ]
          .filter(Boolean)
          .join(" · ") || undefined;
      const catalogTags = runVision
        ? rankSuggestedTags({
            items: itemsRef.current,
            people: peopleRef.current,
            selectedTags: baseItem.tags,
            crateIds: baseItem.crateIds,
            creatorNames: baseItem.creatorNames,
            text: [baseItem.title, textContext].filter(Boolean).join(" "),
            vector: baseItem.vectorPreview,
            selfId: baseItem.id,
            limit: 40,
          }).map((s) => s.tag)
        : undefined;

      let sourceHost = "";
      try {
        if (baseItem.sourceUrl) sourceHost = new URL(baseItem.sourceUrl).hostname.replace(/^www\./, "");
      } catch {
        // Not a URL; skip the hint
      }
      const sourceHint = [
        sourceHost,
        baseItem.fileName,
        baseItem.dominantColors?.length ? `dominant colors ${baseItem.dominantColors.slice(0, 4).join(" ")}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      const visionRes = runVision
        ? await analyzeCargoWithFirebaseAI({
            title: baseItem.title,
            kind: baseItem.kind,
            imageBlob: imageBlob ?? null,
            imageUrl,
            textContext,
            existingTags: baseItem.tags,
            catalogTags,
            sourceHint,
            idToken,
          })
        : null;
      const visionError = visionRes && "error" in visionRes ? visionRes.error : null;
      const vision = visionRes && !("error" in visionRes) ? visionRes : null;
      const suggestedTags = vision ? normalizeSuggestedTags(vision.suggestedTags, baseItem.tags) : null;
      const mergedCreators =
        vision?.detectedCreator && baseItem.creatorNames.length === 0
          ? [vision.detectedCreator]
          : baseItem.creatorNames;
      const aiSummary = vision?.aiSummary ?? baseItem.aiSummary ?? null;
      const vectorPreview = await computeCargoEmbedding({
        text: [baseItem.title, baseItem.quoteText, baseItem.notes, aiSummary, ...mergedCreators, ...baseItem.tags, ...(suggestedTags ?? [])]
          .filter(Boolean)
          .join(" "),
        idToken,
        itemId: baseItem.id,
      });

      const latest = itemsRef.current.find((x) => x.id === baseItem.id);
      if (!latest) return visionError ? { error: visionError } : suggestedTags;

      const nextCreators = vision
        ? latest.creatorNames.length > 0
          ? latest.creatorNames
          : mergedCreators
        : latest.creatorNames;
      const nextSummary = vision ? aiSummary : latest.aiSummary;
      const nextSuggestions = vision
        ? normalizeSuggestedTags(vision.suggestedTags, latest.tags)
        : latest.suggestedTags;
      const enriched: CargoItem = {
        ...latest,
        creatorNames: nextCreators,
        aiSummary: nextSummary,
        suggestedTags: nextSuggestions,
        searchTokens: buildSearchTokens([
          latest.title,
          latest.quoteText,
          latest.notes,
          nextSummary,
          latest.originLocation?.label,
          latest.originLocation?.country,
          latest.foundLocation?.label,
          latest.foundLocation?.country,
          ...nextCreators,
          ...latest.tags,
        ]),
        vectorPreview,
        updatedAt: Date.now(),
      };

      setItems((prev) => prev.map((x) => (x.id === baseItem.id ? enriched : x)));
      if (user) {
        await upsertCloudItem(user.uid, enriched).catch(() => undefined);
      }
      return visionError ? { error: visionError } : nextSuggestions ?? suggestedTags;
    },
    [user]
  );

  const landedToast = useCallback(
    (item: CargoItem) =>
      pushToast(`נפרק: ${truncateSmart(item.title, 26)}`, {
        label: "שיבוץ",
        run: () => setStowTargetId(item.id),
      }),
    [pushToast]
  );

  const handleIntakeFiles = useCallback(
    async (
      files: File[],
      meta?: {
        creatorNames?: string[];
        tags?: string[];
        crateIds?: string[];
        sourceUrl?: string | null;
        originLocation?: CargoLocation | null;
        foundLocation?: CargoLocation | null;
      }
    ): Promise<CargoItem | null> => {
      if (!user || files.length === 0) return null;
      let last: CargoItem | null = null;
      for (const file of files) {
        if (file.size > MAX_UPLOAD_BYTES) {
          pushToast(`${file.name} גדול מ־200MB`);
          continue;
        }
        try {
          const now = Date.now();
          const itemId = newId("cargo");
          const { image: processed, excerpt } = await previewFile(file);
          const isImage = isImageFile(file);
          const mimeType = inferMimeType(file);
          const uploaded = await uploadCargoAssetsToCloud({
            uid: user.uid,
            itemId,
            originalFile: file,
            thumbBlob: processed?.thumbBlob,
          });
          const fileName = file.name.slice(0, 280);
          const title = (file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "קובץ").slice(0, 280);
          const item: CargoItem = {
            id: itemId,
            kind: isImage ? "image" : "file",
            title,
            creatorIds: [],
            creatorNames: meta?.creatorNames ?? [],
            sourceUrl: meta?.sourceUrl ?? null,
            tags: meta?.tags ?? [],
            crateIds: meta?.crateIds ?? (currentId ? [currentId] : []),
            originLocation: meta?.originLocation ?? null,
            foundLocation: meta?.foundLocation ?? null,
            ...uploaded,
            fileName,
            mimeType,
            fileSize: file.size,
            textExcerpt: excerpt ? excerpt.slice(0, 10000) : null,
            width: processed?.width ?? null,
            height: processed?.height ?? null,
            dominantColors: processed?.dominantColors ?? [fileBadge({ fileName, mimeType }).color],
            searchTokens: buildSearchTokens([
              title,
              fileName,
              meta?.originLocation?.label,
              meta?.originLocation?.country,
              meta?.foundLocation?.label,
              meta?.foundLocation?.country,
              ...(meta?.creatorNames ?? []),
              ...(meta?.tags ?? []),
            ]),
            vectorPreview: deterministicFeatureVector(title, 768),
            createdAt: now,
            updatedAt: now,
          };
          const saved = await persistItem(item);
          if (saved) {
            last = item;
            void enrichItemInBackground(item, processed?.thumbBlob);
          }
        } catch {
          pushToast(`לא הצלחנו להעלות את ${file.name}`);
        }
      }
      return last;
    },
    [currentId, enrichItemInBackground, persistItem, pushToast, user]
  );

  const handleUploadExtraImages = useCallback(
    async (itemId: string, files: File[]): Promise<CargoImage[]> => {
      if (!user || files.length === 0) return [];
      const out: CargoImage[] = [];
      for (const file of files) {
        if (!isImageFile(file)) continue;
        if (file.size > MAX_UPLOAD_BYTES) {
          pushToast(`${file.name} גדול מ־200MB`);
          continue;
        }
        try {
          const assetKey = newId("img");
          const { image: processed } = await previewFile(file);
          const mimeType = inferMimeType(file);
          const uploaded = await uploadCargoAssetsToCloud({
            uid: user.uid,
            itemId,
            originalFile: file,
            thumbBlob: processed?.thumbBlob,
            assetKey,
          });
          out.push({
            id: assetKey,
            storagePath: uploaded.storagePath,
            downloadUrl: uploaded.downloadUrl,
            thumbUrl: uploaded.thumbUrl,
            fileName: file.name.slice(0, 280),
            mimeType,
            fileSize: file.size,
            width: processed?.width ?? null,
            height: processed?.height ?? null,
          });
        } catch {
          pushToast(`לא הצלחנו להעלות את ${file.name}`);
        }
      }
      return out;
    },
    [pushToast, user]
  );

  const handleCleanupStoragePaths = useCallback((paths: string[]) => {
    void deleteCargoStoragePaths(paths);
  }, []);

  const handleAddStructuredCargo = useCallback(
    async (payload: {
      kind: Exclude<CargoKind, "image">;
      title: string;
      creatorNames: string[];
      sourceUrl: string | null;
      tags: string[];
      crateIds: string[];
      originLocation?: CargoLocation | null;
      foundLocation?: CargoLocation | null;
      quoteText?: string;
      bookYear?: string;
      bookCoverUrl?: string;
    }): Promise<CargoItem | null> => {
      if (!user) return null;
      let title = payload.title;
      let resolvedUrl = payload.sourceUrl;
      let linkMeta: CargoItem["linkMeta"] = null;
      let creatorNames = payload.creatorNames;

      if (payload.kind === "link" && payload.sourceUrl) {
        const res = await fetch("/api/unfurl", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: payload.sourceUrl }),
        }).catch(() => null);
        if (res?.ok) {
          const meta = (await res.json()) as {
            url?: string;
            title?: string;
            siteName?: string;
            excerpt?: string | null;
            previewImage?: string | null;
            author?: string | null;
          };
          if (meta.url && /^https?:\/\//i.test(meta.url)) resolvedUrl = meta.url;
          if (meta.title && payload.title === payload.sourceUrl) title = meta.title;
          linkMeta = {
            siteName: meta.siteName ?? null,
            excerpt: meta.excerpt ?? null,
            previewImage: meta.previewImage ?? null,
          };
          if (meta.author && creatorNames.length === 0) creatorNames = [meta.author];
        }
      }

      const now = Date.now();
      const item: CargoItem = {
        id: newId("cargo"),
        kind: payload.kind,
        title,
        creatorIds: [],
        creatorNames,
        sourceUrl: resolvedUrl,
        tags: payload.tags,
        crateIds: payload.crateIds,
        originLocation: payload.originLocation ?? null,
        foundLocation: payload.foundLocation ?? null,
        quoteText: payload.quoteText ?? null,
        bookMeta:
          payload.kind === "book"
            ? { author: creatorNames[0] ?? null, year: payload.bookYear ?? null, coverUrl: payload.bookCoverUrl || null }
            : null,
        linkMeta,
        dominantColors:
          payload.kind === "quote" ? ["#F96928"] : payload.kind === "book" ? ["#C6BAFF"] : ["#DBFA38"],
        searchTokens: buildSearchTokens([
          title,
          payload.quoteText,
          payload.originLocation?.label,
          payload.originLocation?.country,
          payload.foundLocation?.label,
          payload.foundLocation?.country,
          ...creatorNames,
          ...payload.tags,
        ]),
        vectorPreview: deterministicFeatureVector([title, payload.quoteText, ...payload.tags].filter(Boolean).join(" "), 768),
        createdAt: now,
        updatedAt: now,
      };
      await persistItem(item);
      void enrichItemInBackground(item, null);
      return item;
    },
    [enrichItemInBackground, persistItem, user]
  );

  /** Fetches one album photo: straight from the source when it allows it, else through our proxy */
  const fetchAlbumImage = useCallback(async (img: AlbumImage): Promise<Blob | null> => {
    const ok = (r: Response) => r.ok && (r.headers.get("content-type") ?? "").startsWith("image/");
    try {
      const direct = await fetch(img.url, { mode: "cors", referrerPolicy: "no-referrer" });
      if (ok(direct)) return await direct.blob();
    } catch {
      /* no CORS: fall back to the proxy */
    }
    try {
      const proxied = await fetch(`/api/download?url=${encodeURIComponent(img.proxyUrl)}&filename=${encodeURIComponent(img.name)}`);
      if (ok(proxied)) return await proxied.blob();
    } catch {
      /* counted as failed */
    }
    return null;
  }, []);

  // Shared albums (Google Photos, Albo): every photo lands on the root dock (the sorting area)
  const albumImportBusy = useRef(false);
  const importAlbum = useCallback(
    async (link: string) => {
      if (!user) return;
      if (albumImportBusy.current) {
        pushToast("כבר פורקים אלבום, נסו שוב כשיסתיים");
        return;
      }
      albumImportBusy.current = true;
      try {
        pushToast("קוראים את האלבום…", undefined, 20000);
        const res = await fetch(`/api/album?url=${encodeURIComponent(link)}`).catch(() => null);
        const listing = res?.ok ? ((await res.json()) as AlbumListing) : null;
        if (!listing || listing.images.length === 0) {
          pushToast("לא הצלחנו לקרוא תמונות מהקישור. ודאו שהאלבום משותף בקישור ציבורי");
          return;
        }
        const already = new Set(
          itemsRef.current.filter((it) => it.sourceUrl === link && it.fileName).map((it) => it.fileName as string)
        );
        const todo = listing.images.filter((img) => !already.has(img.name));
        const albumName = listing.title ? truncateSmart(listing.title, 26) : "האלבום";
        if (todo.length === 0) {
          pushToast(`כל התמונות מ${albumName} כבר על הרציף`);
          return;
        }
        let landed = 0;
        let failedCount = 0;
        for (const img of todo) {
          pushToast(`פורקים את ${albumName}: ${landed + failedCount + 1} מתוך ${todo.length}`, undefined, 20000);
          const blob = await fetchAlbumImage(img);
          if (!blob) {
            failedCount++;
            continue;
          }
          const ext = blob.type.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
          const name = /\.[a-z0-9]{2,5}$/i.test(img.name) ? img.name : `${img.name}.${ext}`;
          const item = await handleIntakeFiles([new File([blob], name, { type: blob.type || "image/jpeg" })], {
            crateIds: [],
            sourceUrl: link,
          });
          if (item) landed++;
          else failedCount++;
        }
        const skipped = listing.images.length - todo.length;
        pushToast(
          `נפרקו ${landed} תמונות מ${albumName} לרציף` +
            (skipped ? `, ${skipped} כבר היו` : "") +
            (failedCount ? `, ${failedCount} נכשלו` : ""),
          undefined,
          12000
        );
      } finally {
        albumImportBusy.current = false;
      }
    },
    [fetchAlbumImage, handleIntakeFiles, pushToast, user]
  );

  const here = currentId ? [currentId] : [];
  useGlobalCargoIntake({
    onPasteFiles: (files) => {
      void handleIntakeFiles(files).then((it) => it && landedToast(it));
    },
    onPasteLink: (url) => {
      if (albumSourceOf(url)) {
        void importAlbum(url);
        return;
      }
      void handleAddStructuredCargo({ kind: "link", title: url, creatorNames: [], sourceUrl: url, tags: [], crateIds: here }).then(
        (it) => it && landedToast(it)
      );
    },
    onPasteQuote: (text) => {
      void handleAddStructuredCargo({
        kind: "quote",
        title: truncateSmart(text, 56),
        creatorNames: [],
        sourceUrl: null,
        tags: [],
        crateIds: here,
        quoteText: text,
      }).then((it) => it && landedToast(it));
    },
  });

  // Share sheet intake (/add): unload onto the open dock once signed in, then offer to stow it
  const [sharedCargo] = useState(readSharedCargo);
  const [pastePromptOpen, setPastePromptOpen] = useState(() => sharedCargo?.kind === "paste");
  const pastePromptRef = useModalDialog<HTMLDivElement>(pastePromptOpen && Boolean(user), () =>
    setPastePromptOpen(false)
  );
  const sharedHandled = useRef(false);

  const unloadShared = useCallback(
    async (shared: { kind: "link"; url: string } | { kind: "quote"; text: string } | { kind: "files"; files: File[] }) => {
      if (shared.kind === "link" && albumSourceOf(shared.url)) {
        await importAlbum(shared.url);
        return;
      }
      pushToast("פורקים את המטען ששיתפת…", undefined, 15000);
      const item = await (shared.kind === "files"
        ? handleIntakeFiles(shared.files)
        : shared.kind === "link"
        ? handleAddStructuredCargo({
            kind: "link",
            title: shared.url,
            creatorNames: [],
            sourceUrl: shared.url,
            tags: [],
            crateIds: [],
          })
        : handleAddStructuredCargo({
            kind: "quote",
            title: truncateSmart(shared.text, 56),
            creatorNames: [],
            sourceUrl: null,
            tags: [],
            crateIds: [],
            quoteText: shared.text,
          }));
      if (!item) {
        pushToast("הפריקה נכשלה");
        return;
      }
      const more = shared.kind === "files" && shared.files.length > 1 ? ` ועוד ${shared.files.length - 1}` : "";
      pushToast(
        `נפרק לרציף: ${truncateSmart(item.title, 26)}${more}`,
        { label: "שיבוץ", run: () => setStowTargetId(item.id) },
        12000
      );
    },
    [handleAddStructuredCargo, handleIntakeFiles, importAlbum, pushToast]
  );

  useEffect(() => {
    if (sharedHandled.current || !user) return;
    sharedHandled.current = true;
    if (window.location.pathname.replace(/\/$/, "") !== "/add") return;
    window.history.replaceState(null, "", "/");
    if (!sharedCargo || sharedCargo.kind === "paste") return;
    queueMicrotask(() => void unloadShared(sharedCargo));
  }, [sharedCargo, unloadShared, user]);

  // Must run straight from the tap: iOS only allows reading the clipboard inside a user gesture
  const pasteSharedPhotos = useCallback(() => {
    const read = navigator.clipboard?.read?.();
    setPastePromptOpen(false);
    if (!read) {
      pushToast("הדפדפן לא מאפשר הדבקה, בחרו מהגלריה");
      setLoadOpen(true);
      return;
    }
    void read
      .then(async (clip) => {
        const files: File[] = [];
        let text = "";
        for (const entry of clip) {
          const imageType = entry.types.find((t) => t.startsWith("image/"));
          if (imageType) {
            const blob = await entry.getType(imageType);
            const ext = imageType.split("/")[1]?.replace("jpeg", "jpg") || "png";
            const n = files.length > 0 ? ` ${files.length + 1}` : "";
            files.push(new File([blob], `תמונה מהטלפון${n}.${ext}`, { type: imageType }));
          } else if (!text && entry.types.includes("text/plain")) {
            text = await (await entry.getType("text/plain")).text();
          }
        }
        const shared = files.length > 0 ? { kind: "files" as const, files } : parseSharedCargo({ text });
        if (shared) {
          await unloadShared(shared);
        } else {
          pushToast("לא נמצאה תמונה להדבקה, בחרו מהגלריה");
          setLoadOpen(true);
        }
      })
      .catch(() => {
        pushToast("ההדבקה בוטלה, אפשר לבחור מהגלריה");
        setLoadOpen(true);
      });
  }, [pushToast, unloadShared]);

  const handleSavePerson = useCallback(
    async (person: Person) => {
      setPeople((prev) => {
        const idx = prev.findIndex((p) => p.id === person.id);
        if (idx < 0) return [person, ...prev];
        const copy = [...prev];
        copy[idx] = person;
        return copy;
      });
      if (user) await upsertCloudPerson(user.uid, person).catch(failed);
    },
    [failed, user]
  );

  const handleDeletePerson = useCallback(
    async (personId: string) => {
      setPeople((prev) => prev.filter((p) => p.id !== personId));
      if (user) await deleteCloudPerson(user.uid, personId).catch(failed);
    },
    [failed, user]
  );

  /* ------------------------------ derived ------------------------------ */

  const searching =
    filters.query.trim().length > 0 ||
    filters.kinds.length > 0 ||
    filters.tags.length > 0 ||
    !!filters.creatorName ||
    !!filters.location ||
    !!filters.colorFamily ||
    filters.dateRange !== "all" ||
    !!filters.proximityAnchorId;

  const searchResults = useMemo(() => {
    if (!searching) return null;
    const base = filterAndRankCargo(items, crates, filters, filters.semanticMode ? queryVector : undefined);
    const trimmed = filters.query.trim();
    if (!filters.semanticMode || !cloudProximity || cloudProximity.query !== trimmed) return base;
    const rank = new Map(cloudProximity.ids.map((id, i) => [id, i]));
    return [...base].sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
  }, [cloudProximity, crates, filters, items, queryVector, searching]);

  const bottleQuotes = useMemo(
    () => items.map((i) => i.quoteText?.trim()).filter((q): q is string => Boolean(q && q.length < 280)),
    [items]
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of items) {
      for (const raw of i.tags) {
        const t = normalizeTag(raw);
        if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    for (const p of people) {
      for (const raw of p.tags) {
        const t = normalizeTag(raw);
        if (t) counts.set(t, (counts.get(t) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
  }, [items, people]);

  const allCreators = useMemo(() => {
    const set = new Set<string>();
    people.forEach((p) => set.add(p.name));
    items.forEach((i) => i.creatorNames.forEach((c) => set.add(c)));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [items, people]);

  const allLocations = useMemo(
    () => aggregateWorldPorts(items).map((p) => p.label),
    [items]
  );

  const bayItems = useMemo(
    () =>
      currentId
        ? items.filter((i) => i.crateIds.includes(currentId))
        : items.filter((i) => i.crateIds.length === 0),
    [currentId, items]
  );

  const inspectedItem = items.find((i) => i.id === inspectedId) ?? null;
  const stowTargetItem = items.find((i) => i.id === stowTargetId) ?? null;
  const confirmDeleteItem = items.find((i) => i.id === confirmDeleteId) ?? null;
  const anchorItem = filters.proximityAnchorId ? items.find((i) => i.id === filters.proximityAnchorId) ?? null : null;

  const similarToInspected = useMemo(() => {
    if (!inspectedItem) return [];
    return items
      .filter((c) => c.id !== inspectedItem.id)
      .map((c) => ({ c, s: scoreCargoProximity(inspectedItem, c) }))
      .filter((x) => x.s > 0.05)
      .sort((a, b) => b.s - a.s)
      .slice(0, 4)
      .map((x) => x.c);
  }, [inspectedItem, items]);

  const truckArrivals = useMemo(
    () =>
      arrivals.map((id): TruckArrival => {
        const it = items.find((i) => i.id === id);
        return {
          key: id,
          color: it?.dominantColors?.[0] ?? "#F96928",
          thumb: it?.thumbUrl ?? it?.linkMeta?.previewImage ?? null,
        };
      }),
    [arrivals, items]
  );

  const handleArrivalDone = useCallback(
    (key: string) => setArrivals((a) => a.filter((x) => x !== key)),
    []
  );
  const handleClearSearch = useCallback(() => setFilters(INITIAL_FILTERS), []);
  const handleOpenUnit = useCallback((id: string) => void navigate(id), [navigate]);

  const openHarbor = useCallback(() => {
    setDeck("harbor");
    const at = currentRef.current;
    window.history.pushState(null, "", at ? `?at=${encodeURIComponent(at)}` : window.location.pathname);
  }, []);

  const openExport = useCallback(() => {
    setDeck("export");
    writeExportSearch(exportBinRef.current, exportIdeaRef.current, "push");
  }, []);

  const openWash = useCallback(() => {
    setDeck("wash");
    const url = "?deck=wash";
    if (window.location.search !== url) window.history.pushState(null, "", url);
  }, []);

  const selectExportBin = useCallback((id: string | null) => {
    setExportBinId(id);
    setExportIdeaId(null);
    writeExportSearch(id, null, "push");
  }, []);

  const openExportIdea = useCallback((id: string | null) => {
    setExportIdeaId(id);
    writeExportSearch(exportBinRef.current, id, "push");
  }, []);

  useEffect(() => {
    if (deck !== "export" || !exportReady) return;
    let bin = exportBinId;
    let idea = exportIdeaId;
    let dirty = false;
    if (bin && !exportBins.some((b) => b.id === bin) && !pendingExportIds.current.bins.has(bin)) {
      bin = null;
      dirty = true;
    }
    if (idea && !exportIdeas.some((item) => item.id === idea) && !pendingExportIds.current.ideas.has(idea)) {
      idea = null;
      dirty = true;
    }
    if (!dirty) return;
    setExportBinId(bin);
    setExportIdeaId(idea);
    writeExportSearch(bin, idea, "replace");
  }, [deck, exportBinId, exportBins, exportIdeaId, exportIdeas, exportReady]);

  const saveExportBin = useCallback(
    (bin: ExportBin) => {
      setExportBins((prev) => {
        const exists = prev.some((b) => b.id === bin.id);
        if (!exists) pendingExportIds.current.bins.add(bin.id);
        return exists ? prev.map((b) => (b.id === bin.id ? bin : b)) : [...prev, bin];
      });
      if (user) void upsertCloudBin(user.uid, bin).catch(failed);
    },
    [failed, user]
  );

  const createExportBin = useCallback(
    (input: { kind: ExportBinKind; parentId: string | null; name: string }) => {
      const now = Date.now();
      const colors = SIGNAL_COLOR_KEYS.filter((key) => key !== "charcoal");
      saveExportBin({
        id: exportId("bin"),
        name: input.name,
        kind: input.kind,
        parentId: input.kind === "box" ? input.parentId : null,
        color: colors[exportBins.length % colors.length],
        order: exportBins.length,
        createdAt: now,
        updatedAt: now,
      });
    },
    [exportBins.length, saveExportBin]
  );

  const renameExportBin = useCallback(
    (bin: ExportBin, name: string) => {
      saveExportBin({ ...bin, name, updatedAt: Date.now() });
    },
    [saveExportBin]
  );

  const deleteExportBin = useCallback(
    (binId: string) => {
      const bin = exportBins.find((b) => b.id === binId);
      if (!bin) return;
      const childIds = exportBins.filter((b) => b.parentId === binId).map((b) => b.id);
      const remove = new Set([binId, ...childIds]);
      for (const id of remove) pendingExportIds.current.bins.delete(id);
      const now = Date.now();
      const nextBinFor = bin.kind === "box" ? bin.parentId : null;
      const moved = exportIdeas.filter((idea) => idea.binId && remove.has(idea.binId));
      setExportBins((prev) => prev.filter((b) => !remove.has(b.id)));
      setExportIdeas((prev) =>
        prev.map((idea) =>
          idea.binId && remove.has(idea.binId) ? { ...idea, binId: nextBinFor, updatedAt: now } : idea
        )
      );
      if (exportBinRef.current && remove.has(exportBinRef.current)) {
        const parent = bin.parentId && !remove.has(bin.parentId) ? bin.parentId : null;
        setExportBinId(parent);
        writeExportSearch(parent, exportIdeaRef.current, "replace");
      }
      if (!user) return;
      void Promise.all([
        ...moved.map((idea) => upsertCloudIdea(user.uid, { ...idea, binId: nextBinFor, updatedAt: now })),
        ...[...remove].map((id) => deleteCloudBin(user.uid, id)),
      ]).catch(failed);
    },
    [exportBins, exportIdeas, failed, user]
  );

  const saveExportIdea = useCallback(
    (idea: ExportIdea) => {
      setExportIdeas((prev) => {
        const exists = prev.some((item) => item.id === idea.id);
        if (!exists) pendingExportIds.current.ideas.add(idea.id);
        return exists ? prev.map((item) => (item.id === idea.id ? idea : item)) : [idea, ...prev];
      });
      if (user) void upsertCloudIdea(user.uid, idea).catch(failed);
    },
    [failed, user]
  );

  const deleteExportIdea = useCallback(
    (ideaId: string) => {
      const idea = exportIdeas.find((item) => item.id === ideaId);
      pendingExportIds.current.ideas.delete(ideaId);
      setExportIdeas((prev) => prev.filter((item) => item.id !== ideaId));
      if (exportIdeaRef.current === ideaId) {
        setExportIdeaId(null);
        if (deck === "export") writeExportSearch(exportBinRef.current, null, "replace");
      }
      if (user && idea) void deleteCloudIdea(user.uid, idea).catch(failed);
    },
    [deck, exportIdeas, failed, user]
  );

  const attachExportFile = useCallback(
    async (ideaId: string, file: File, kind: "image" | "video") => {
      if (!user) return null;
      if (file.size > MAX_UPLOAD_BYTES) {
        pushToast("הקובץ גדול מדי");
        return null;
      }
      try {
        const id = exportId("att");
        const { image } = await previewFile(file);
        const uploaded = await uploadExportAsset({
          uid: user.uid,
          ideaId,
          originalFile: file,
          thumbBlob: image?.thumbBlob,
          assetKey: `${kind === "image" ? "img" : "vid"}-${id}`,
        });
        return {
          id,
          kind,
          url: uploaded.downloadUrl,
          storagePath: uploaded.storagePath,
          thumbUrl: uploaded.thumbUrl,
          title: file.name.slice(0, 300),
          mimeType: (inferMimeType(file) || file.type || null)?.slice(0, 160) ?? null,
          fileName: file.name.slice(0, 300),
        };
      } catch {
        pushToast("ההעלאה נכשלה");
        return null;
      }
    },
    [pushToast, user]
  );

  const showHarbor = useCallback((run: () => void) => {
    setDeck("harbor");
    const at = currentRef.current;
    window.history.pushState(null, "", at ? `?at=${encodeURIComponent(at)}` : window.location.pathname);
    run();
  }, []);

  // Escape closes delete prompt, clears active search, or climbs one level when nothing else is open
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmDeleteId) {
        setConfirmDeleteId(null);
        return;
      }
      if (editingCrateId || inspectedId || loadOpen || stowTargetId || shiftOpen) return;
      if (deck !== "harbor") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (worldOpen || crewOpen) return;
      if (searching) {
        setFilters(INITIAL_FILTERS);
        return;
      }
      if (!currentId) return;
      const parent = crates.find((c) => c.id === currentId)?.parentId ?? null;
      void navigate(parent);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmDeleteId, crates, crewOpen, currentId, deck, editingCrateId, inspectedId, loadOpen, navigate, searching, shiftOpen, stowTargetId, worldOpen]);

  /* ------------------------------ render ------------------------------ */

  if (!isFirebaseConfigured || !authReady || !user) {
    return (
      <MotionConfig reducedMotion="user">
        <HarborWater />
        <SignInGate
          configured={isFirebaseConfigured}
          sharing={sharedCargo !== null}
          loading={!authReady}
          onSignIn={async () => {
            const fb = getFirebaseClient();
            if (!fb) return;
            try {
              await signInWithPopup(fb.auth, fb.googleProvider);
            } catch {
              pushToast("ההתחברות לא הושלמה");
            }
          }}
        />
        <Toast toast={toast} onClose={() => setToast(null)} />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <HarborWater />
      <HarborEasterEggs quotes={bottleQuotes} />
      {deck === "harbor" && (
      <GantryCraneDropzone
        activeCrateName={currentId ? crates.find((c) => c.id === currentId)?.name ?? null : null}
        onDropFiles={(files) => void handleIntakeFiles(files).then((it) => it && landedToast(it))}
      />
      )}
      <HarborHud
        deck={deck}
        crates={crates}
        currentId={currentId}
        searching={searching}
        editingCrateId={editingCrateId}
        editingHasContents={Boolean(
          editingCrateId &&
            (crates.some((c) => c.parentId === editingCrateId) ||
              items.some((i) => i.crateIds.includes(editingCrateId)))
        )}
        filters={filters}
        advancedOpen={advancedOpen}
        searchInputRef={searchInputRef}
        onNavigate={(id) => {
          setFilters(INITIAL_FILTERS);
          void navigate(id);
        }}
        onEditCrate={setEditingCrateId}
        onFiltersChange={setFilters}
        onToggleAdvanced={() => setAdvancedOpen((v) => !v)}
        onOpenLoad={() => setLoadOpen(true)}
        onOpenWorld={() => openView("world")}
        onOpenCrew={() => openView("crew")}
        onOpenExport={openExport}
        onOpenWash={openWash}
        onOpenHarbor={openHarbor}
        onUpdateCrate={handleUpdateCrate}
        onDeleteCrate={handleDeleteCrate}
        shiftChip={user ? <ShiftChip summary={shift.summary} gain={shift.gain} onOpen={() => setShiftOpen(true)} /> : null}
      />
      <ShiftPanel
        open={shiftOpen}
        summary={shift.summary}
        onClose={() => setShiftOpen(false)}
        onGoQuay={() => {
          setShiftOpen(false);
          showHarbor(() => {
            setFilters(INITIAL_FILTERS);
            void navigate(null);
          });
        }}
      />

      {deck === "wash" ? (
        <main id="cargo-bay-main" tabIndex={-1} className="outline-none">
          <h1 className="sr-only">שטיפה</h1>
          <WashDeck
            items={items}
            cloudError={cloudError}
            suspendKeys={inspectedId !== null}
            onOpenItem={setInspectedId}
          />
        </main>
      ) : deck === "export" ? (
        <>
        {cloudError && (
          <p role="alert" className="fixed inset-x-3 top-[calc(68px+env(safe-area-inset-top))] z-30 rounded-xl bg-[var(--status-danger)]/15 px-4 py-3 text-sm font-semibold">
            אין גישה למסד הנתונים: <bdi dir="ltr">{cloudError}</bdi>
          </p>
        )}
        <main id="cargo-bay-main" tabIndex={-1} className="outline-none">
        <h1 className="sr-only">מחלקת ייצוא</h1>
        <ExportDeck
          bins={exportBins}
          ideas={exportIdeas}
          items={items}
          people={people}
          binId={exportBinId}
          ideaId={exportIdeaId}
          suspendEscape={inspectedId !== null}
          onSelectBin={selectExportBin}
          onOpenIdea={openExportIdea}
          onCreateBin={createExportBin}
          onRenameBin={renameExportBin}
          onDeleteBin={deleteExportBin}
          onSaveIdea={saveExportIdea}
          onDeleteIdea={deleteExportIdea}
          onAttachFile={attachExportFile}
          onReleaseFiles={(paths) => void deleteExportStoragePaths(paths)}
          onOpenCargo={setInspectedId}
        />
        </main>
        </>
      ) : (
      <div
        onClick={(e) => {
          // A click on the open water (not on the hull, cards or controls) climbs one level
          if (!currentId || searching || closing) return;
          if (e.target instanceof Element && e.target.closest("[data-dock-surface]")) return;
          const parent = crates.find((c) => c.id === currentId)?.parentId ?? null;
          void navigate(parent);
        }}
        className={`relative z-10 min-h-dvh ${currentId && !searching ? "cursor-pointer" : ""}`}
      >
        <HarborSkyline
          arrivals={truckArrivals}
          itemCount={items.length}
          compact={scene === "compact"}
          onArrivalDone={handleArrivalDone}
        />
        <main
          id="cargo-bay-main"
          tabIndex={-1}
          style={{ paddingTop: scene === "compact" ? "calc(var(--hud-h, 60px) + 100px)" : "calc(var(--hud-h, 60px) + 176px)" }}
          className="relative mx-auto w-full max-w-[1500px] px-2.5 pb-28 outline-none sm:px-6 sm:pb-24"
        >
          <h1 className="sr-only">
            {currentId ? `הנמל: ${crates.find((c) => c.id === currentId)?.name ?? ""}` : "הנמל"}
          </h1>
          {(advancedOpen || anchorItem) && (
            <div data-dock-surface className="mb-5">
              <AdvancedFilterDrawer
                open={advancedOpen}
                filters={filters}
                allTags={allTags}
                allCreators={allCreators}
                allLocations={allLocations}
                proximityAnchorItem={anchorItem}
                onChange={setFilters}
                onReset={() => setFilters(INITIAL_FILTERS)}
              />
            </div>
          )}
          {cloudError && (
            <p role="alert" className="mb-4 rounded-xl bg-[var(--status-danger)]/15 px-4 py-3 text-sm font-semibold text-[var(--harbor-ink)]">
              אין גישה למסד הנתונים: <bdi dir="ltr">{cloudError}</bdi>
            </p>
          )}
          {!cloudReady && !cloudError ? (
            <div className="flex justify-center py-24">
              <ContainerShipSvg className="vessel-bob h-14 w-28 opacity-70" />
            </div>
          ) : (
            <DockStage
              crates={crates}
              items={items}
              currentId={currentId}
              closing={closing}
              returningId={returningId}
              arrivingCrateIds={arrivingCrateIds}
              doomedCrateIds={doomedCrateIds}
              newItemIds={newItemIds}
              searchResults={searchResults}
              searchLabel={anchorItem?.title ?? filters.location ?? null}
              onClearSearch={handleClearSearch}
              onTrySimilar={
                filters.query.trim().length >= 2 && !filters.semanticMode
                  ? () => setFilters((f) => ({ ...f, semanticMode: true }))
                  : undefined
              }
              onOpenUnit={handleOpenUnit}
              onEditUnit={setEditingCrateId}
              onOpenItem={setInspectedId}
              onCreateUnit={handleCreateCrate}
              onStow={handleStow}
              onDeleteItems={handleDeleteItems}
            />
          )}
        </main>
      </div>
      )}

      <CargoInspectorSheet
        key={inspectedItem ? "inspector-open" : "inspector-closed"}
        item={inspectedItem}
        items={items}
        areaItems={searchResults ?? bayItems}
        crates={crates}
        people={people}
        similarItems={similarToInspected}
        onClose={() => setInspectedId(null)}
        onSelectItem={setInspectedId}
        onUpdateItem={(u) => {
          const next = {
            ...u,
            searchTokens: buildSearchTokens([
              u.title,
              u.fileName,
              ...(u.extraImages ?? []).map((img) => img.fileName),
              u.quoteText,
              u.notes,
              u.aiSummary,
              u.originLocation?.label,
              u.originLocation?.country,
              u.foundLocation?.label,
              u.foundLocation?.country,
              ...u.creatorNames,
              ...u.tags,
            ]),
            updatedAt: Date.now(),
          };
          void persistItem(next);
          void enrichItemInBackground(next, null, { vision: false });
        }}
        onUploadExtraImages={handleUploadExtraImages}
        onCleanupStoragePaths={handleCleanupStoragePaths}
        onSuggestTags={(item) => enrichItemInBackground(item, null, { vision: true })}
        onFilterByTag={(tag) => {
          showHarbor(() => {
            setInspectedId(null);
            setFilters({ ...INITIAL_FILTERS, tags: [tag] });
          });
        }}
        onFilterByCreator={(creatorName) => {
          showHarbor(() => {
            setInspectedId(null);
            setFilters({ ...INITIAL_FILTERS, creatorName });
          });
        }}
        onFilterByLocation={(location) => {
          showHarbor(() => {
            setInspectedId(null);
            closeView();
            setFilters({ ...INITIAL_FILTERS, location });
          });
        }}
        onDeleteItem={removeItem}
        onDownload={(it) => void downloadCargoOriginal(it)}
        onSelectSimilar={(s) => setInspectedId(s.id)}
        onFilterBayBySimilar={(it) => {
          showHarbor(() => {
            setInspectedId(null);
            setFilters({ ...INITIAL_FILTERS, proximityAnchorId: it.id });
          });
        }}
        onNavigateToCrate={(id) => {
          setDeck("harbor");
          setInspectedId(null);
          setFilters(INITIAL_FILTERS);
          void navigate(id);
        }}
        onQuickAddPerson={({ name }) => {
          const now = Date.now();
          void handleSavePerson({
            id: newId("person"),
            name,
            role: "יוצר",
            color: SIGNAL_COLOR_KEYS[people.length % SIGNAL_COLOR_KEYS.length],
            shape: DOCK_SHAPE_KEYS[people.length % DOCK_SHAPE_KEYS.length],
            tags: [],
            crateIds: [],
            createdAt: now,
            updatedAt: now,
          });
          pushToast(`${name} נוסף לצוות`);
        }}
      />

      <LoadCargoSheet
        open={loadOpen}
        targetCrateId={currentId}
        crates={crates}
        items={items}
        people={people}
        onClose={() => setLoadOpen(false)}
        onUploadFiles={handleIntakeFiles}
        onUploaded={(item, fileCount) => {
          if (item.kind === "image" && fileCount === 1) setInspectedId(item.id);
          else landedToast(item);
        }}
        onAddStructuredCargo={(payload) => {
          // A shared-album link unpacks into its photos instead of one link card
          if (payload.kind === "link" && payload.sourceUrl && albumSourceOf(payload.sourceUrl)) {
            void importAlbum(payload.sourceUrl);
            return Promise.resolve(null);
          }
          return handleAddStructuredCargo(payload);
        }}
      />

      <StowToCrateModal
        item={stowTargetItem}
        crates={crates}
        items={items}
        people={people}
        onClose={() => setStowTargetId(null)}
        onToggleCrateForItem={handleToggleCrateForItem}
        onUpdateItem={(u) => {
          void persistItem({
            ...u,
            searchTokens: buildSearchTokens([
              u.title,
              u.quoteText,
              u.notes,
              u.aiSummary,
              u.originLocation?.label,
              u.originLocation?.country,
              u.foundLocation?.label,
              u.foundLocation?.country,
              ...u.creatorNames,
              ...u.tags,
            ]),
            updatedAt: Date.now(),
          });
        }}
      />

      <AnimatePresence>
        {worldOpen && (
          <motion.div
            ref={worldRef}
            className="fixed inset-0 z-[90] overflow-y-auto bg-[var(--harbor-bg)] px-4 pb-16 pt-5 sm:px-8"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={MOTION.settle}
            role="dialog"
            aria-modal="true"
            aria-label="נמלי העולם"
          >
            <WorldPortsView
              items={items}
              onClose={closeView}
              onInspectItem={setInspectedId}
              onUpdateItem={(u) => {
                const next = {
                  ...u,
                  searchTokens: buildSearchTokens([
                    u.title,
                    u.fileName,
                    ...(u.extraImages ?? []).map((img) => img.fileName),
                    u.quoteText,
                    u.notes,
                    u.aiSummary,
                    u.originLocation?.label,
                    u.originLocation?.country,
                    u.foundLocation?.label,
                    u.foundLocation?.country,
                    ...u.creatorNames,
                    ...u.tags,
                  ]),
                  updatedAt: Date.now(),
                };
                void persistItem(next);
              }}
              onFilterHarborByLocation={(location) => {
                closeView();
                setFilters({ ...INITIAL_FILTERS, location });
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {crewOpen && (
          <motion.div
            ref={crewRef}
            className="fixed inset-0 z-[90] overflow-y-auto bg-[var(--harbor-bg)] px-4 pb-16 pt-5 sm:px-8"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            transition={MOTION.settle}
            role="dialog"
            aria-modal="true"
            aria-label="צוות"
          >
            <div className="mx-auto max-w-6xl">
              <div className="mb-4 flex justify-end">
                <button
                  type="button"
                  onClick={closeView}
                  aria-label="סגור"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-white/8 hover:bg-white/14 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <CrewRosterView
                people={people}
                items={items}
                crates={crates}
                onSavePerson={handleSavePerson}
                onDeletePerson={handleDeletePerson}
                onFilterBayByCreator={(creatorName) => {
                  closeView();
                  setFilters({ ...INITIAL_FILTERS, creatorName });
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Toast toast={toast} onClose={() => setToast(null)} />

      <AnimatePresence>
        {overOcean && (
          <motion.div
            key="ocean-drop-cue"
            aria-hidden="true"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-4 sm:bottom-5"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--status-danger)]/55 bg-[#090d16]/95 px-4 py-2 text-xs font-bold text-white shadow-[var(--shadow-sheet)]">
              <Waves className="h-4 w-4 text-[var(--status-danger)]" />
              <span>שחררו לים להסרה מהרציף</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {pastePromptOpen && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setPastePromptOpen(false)}
              data-modal-backdrop
              aria-hidden="true"
              className="fixed inset-0 bg-black/70"
            />
            <motion.div
              ref={pastePromptRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="paste-shared-title"
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.15 }}
              className="relative z-10 w-full max-w-sm space-y-4 rounded-2xl border border-white/12 bg-[var(--harbor-hull)] p-5 shadow-[var(--shadow-sheet)]"
            >
              <div className="space-y-1.5">
                <h2 id="paste-shared-title" className="text-base font-extrabold text-[var(--harbor-ink)]">
                  לפרוק את התמונות ששיתפת?
                </h2>
                <p className="text-sm leading-relaxed text-[var(--harbor-ink-secondary)]">
                  הן מחכות בלוח. אחרי הלחיצה, אשרו ״הדבק״ בבועה שתופיע.
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPastePromptOpen(false)}
                  className="min-h-[44px] rounded-xl bg-white/8 px-4 text-sm font-bold text-[var(--harbor-ink)] hover:bg-white/14 cursor-pointer"
                >
                  לא עכשיו
                </button>
                <button
                  type="button"
                  autoFocus
                  onClick={pasteSharedPhotos}
                  className="min-h-[44px] rounded-xl bg-[var(--signal-buoy)] px-4 text-sm font-extrabold text-[#090A0C] hover:brightness-110 cursor-pointer"
                >
                  פריקה לרציף
                </button>
              </div>
            </motion.div>
          </div>
        )}
        {confirmDeleteItem && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmDeleteId(null)}
              data-modal-backdrop
              aria-hidden="true"
              className="fixed inset-0 bg-black/70"
            />
            <motion.div
              ref={confirmRef}
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="confirm-delete-title"
              aria-describedby="confirm-delete-body"
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.15 }}
              className="relative z-10 w-full max-w-sm space-y-4 rounded-2xl border border-white/12 bg-[var(--harbor-hull)] p-5 shadow-[var(--shadow-sheet)]"
            >
              <div className="space-y-1.5">
                <h2 id="confirm-delete-title" className="text-base font-extrabold text-[var(--harbor-ink)]">למחוק את הפריט?</h2>
                <p id="confirm-delete-body" className="text-sm leading-relaxed text-[var(--harbor-ink-secondary)]">
                  זהו המיקום היחיד של <bdi className="font-bold text-[var(--harbor-ink)]">{confirmDeleteItem.title}</bdi>. מחיקה תסיר אותו לצמיתות מהנמל.
                </p>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  autoFocus
                  onClick={() => setConfirmDeleteId(null)}
                  className="min-h-[44px] rounded-xl bg-white/8 px-4 text-sm font-bold text-[var(--harbor-ink)] hover:bg-white/14 cursor-pointer"
                >
                  השאר
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = confirmDeleteItem;
                    setConfirmDeleteId(null);
                    void removeItem(target);
                  }}
                  className="min-h-[44px] rounded-xl bg-[var(--status-danger-solid)] px-4 text-sm font-extrabold text-white hover:brightness-110 cursor-pointer"
                >
                  מחק לצמיתות
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}

function SignInGate({
  configured,
  sharing,
  loading,
  onSignIn,
}: {
  configured: boolean;
  sharing: boolean;
  loading: boolean;
  onSignIn: () => void;
}) {
  return (
    <main className="relative z-10 flex min-h-dvh flex-col items-center justify-center gap-8 px-6 text-center">
      <motion.div
        initial={{ x: -260, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={MOTION.sail}
        className="vessel-bob"
      >
        <ContainerShipSvg className="h-24 w-48" />
      </motion.div>
      <h1 className="text-3xl font-extrabold tracking-tight text-[var(--harbor-ink)]">הנמל</h1>
      {sharing && configured && !loading && (
        <p className="text-sm text-[var(--harbor-ink-secondary)]">התחברו כדי לפרוק את מה ששיתפתם</p>
      )}
      {!configured ? (
        <p className="text-sm text-[var(--harbor-ink-secondary)]">חסרות הגדרות Firebase</p>
      ) : loading ? (
        <p className="text-sm text-[var(--harbor-ink-muted)]">מתקרבים לרציף…</p>
      ) : (
        <motion.button
          type="button"
          onClick={onSignIn}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.96 }}
          className="min-h-[50px] rounded-full bg-[var(--signal-buoy)] px-7 text-base font-extrabold text-[#090A0C] cursor-pointer"
        >
          כניסה עם Google
        </motion.button>
      )}
    </main>
  );
}

function Toast({ toast, onClose }: { toast: ToastMessage | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          key={toast.id}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12 }}
          transition={MOTION.settle}
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 z-[60] flex w-max max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-white/12 bg-[#151a23] py-2 ps-5 pe-2 text-sm font-semibold text-[var(--harbor-ink)] shadow-[var(--shadow-sheet)] sm:bottom-5"
        >
          <bdi className="min-w-0 wrap-anywhere">{toast.text}</bdi>
          {toast.action ? (
            <button
              type="button"
              onClick={() => {
                toast.action?.run();
                onClose();
              }}
              className="min-h-11 shrink-0 rounded-full bg-[var(--signal-buoy)] px-3.5 text-xs font-bold text-[#090A0C] cursor-pointer sm:min-h-[34px]"
            >
              {toast.action.label}
            </button>
          ) : (
            <span className="w-2" />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
