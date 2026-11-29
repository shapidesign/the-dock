"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, signInWithPopup, signOut, type User } from "firebase/auth";
import {
  ChevronLeft,
  FolderTree,
  Layers,
  PanelRight,
  Plus,
  Search,
  Undo2,
  Upload,
  Users,
} from "lucide-react";
import {
  SIGNAL_COLOR_KEYS,
  type AdvancedSearchFilters,
  type CargoItem,
  type CargoKind,
  type Crate,
  type DockShapeKey,
  type Person,
  type SignalColorKey,
  type VesselActivity,
} from "@/lib/types";
import {
  buildSearchTokens,
  deterministicFeatureVector,
  filterAndRankCargo,
  getCratePath,
  getDescendantCrateIds,
  scoreCargoProximity,
  truncateSmart,
} from "@/lib/dock-utils";
import { fileToDataUrl, processImageOnClient } from "@/lib/image-processing";
import { getFirebaseClient, isFirebaseConfigured } from "@/lib/firebase/client";
import {
  analyzeCargoWithFirebaseAI,
  computeCargoEmbedding,
} from "@/lib/ai/visionAndVectors";
import {
  deleteCloudCrate,
  deleteCloudItem,
  deleteCloudPerson,
  downloadCargoOriginal,
  loadLocalHarbor,
  saveLocalHarbor,
  subscribeCloudHarbor,
  uploadCargoAssetsToCloud,
  upsertCloudCrate,
  upsertCloudItem,
  upsertCloudPerson,
} from "@/lib/harbor-store";
import { useGlobalCargoIntake } from "@/hooks/useGlobalCargoIntake";
import { DOCK_SHAPE_KEYS, ContainerShipSvg } from "@/components/shapes/DockShapes";
import { NotchedCrateCard } from "@/components/dock/NotchedCrateCard";
import { GantryCraneDropzone } from "@/components/dock/GantryCraneDropzone";
import { HarborStatusShip } from "@/components/dock/HarborStatusShip";
import { HarborPierStage } from "@/components/dock/HarborPierStage";
import { CrateSidebar } from "@/components/dock/CrateSidebar";
import { CargoCard } from "@/components/cargo/CargoCard";
import { CargoInspectorSheet } from "@/components/cargo/CargoInspectorSheet";
import { LoadCargoSheet } from "@/components/cargo/LoadCargoSheet";
import { CrewRosterView } from "@/components/cargo/CrewRosterView";
import {
  PostEntryDockBanner,
  StowToCrateModal,
} from "@/components/cargo/StowToCrateModal";
import {
  AdvancedFilterDrawer,
  HelmSearchControls,
} from "@/components/search/AdvancedFilterBar";

const INITIAL_FILTERS: AdvancedSearchFilters = {
  query: "",
  kinds: [],
  crateId: null,
  includeSubcrates: true,
  creatorName: null,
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
  undo?: () => void;
}

export function HarborApp() {
  const [crates, setCrates] = useState<Crate[]>([]);
  const [items, setItems] = useState<CargoItem[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState<"bay" | "people">("bay");
  const [desktopSidebarVisible, setDesktopSidebarVisible] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [loadSheetOpen, setLoadSheetOpen] = useState(false);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [stowTargetId, setStowTargetId] = useState<string | null>(null);
  const [postEntryId, setPostEntryId] = useState<string | null>(null);
  const [arrivalSignal, setArrivalSignal] = useState(1);
  const [latestCargoTitle, setLatestCargoTitle] = useState<string | null>(null);

  const [filters, setFilters] = useState<AdvancedSearchFilters>(INITIAL_FILTERS);
  const [queryVector, setQueryVector] = useState<number[] | undefined>(undefined);
  const [cloudProximityIds, setCloudProximityIds] = useState<string[] | null>(null);
  const [activity, setActivity] = useState<VesselActivity>({
    state: "idle",
    label: "הנמל מוכן · Harbor Ready",
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const pushToast = useCallback((text: string, undo?: () => void) => {
    const id = Date.now();
    setToast({ id, text, undo });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  // Keyboard shortcut: Cmd+B toggles starboard crate taskbar
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setDesktopSidebarVisible((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Load Local Harbor first, then attach Firebase Auth + Firestore if configured
  useEffect(() => {
    let mounted = true;
    loadLocalHarbor().then((snap) => {
      if (!mounted) return;
      setCrates(snap.crates);
      setItems(snap.items);
      setPeople(snap.people);
      setHydrated(true);
    });

    const fb = getFirebaseClient();
    if (!fb) return () => { mounted = false; };

    const unsubAuth = onAuthStateChanged(fb.auth, (nextUser) => {
      const ownerLock = process.env.NEXT_PUBLIC_OWNER_EMAIL?.trim().toLowerCase();
      if (
        nextUser &&
        ownerLock &&
        nextUser.email?.toLowerCase() !== ownerLock
      ) {
        signOut(fb.auth);
        pushToast("החשבון אינו תואם את NEXT_PUBLIC_OWNER_EMAIL.");
        return;
      }
      setUser(nextUser);
    });

    return () => {
      mounted = false;
      unsubAuth();
    };
  }, [pushToast]);

  // Subscribe to Cloud Firestore collections when authenticated
  useEffect(() => {
    if (!user) return;
    setActivity({ state: "docked", label: "מסונכרן לענן · Cloud Synced" });
    const unsub = subscribeCloudHarbor(user.uid, {
      onCrates: setCrates,
      onItems: setItems,
      onPeople: setPeople,
    });
    return () => unsub();
  }, [user]);

  // Mirror state to IndexedDB when running locally (unauthenticated)
  useEffect(() => {
    if (!hydrated || user) return;
    saveLocalHarbor({ crates, items, people, seeded: true }).catch(() => undefined);
  }, [crates, items, people, hydrated, user]);

  // Compute query embedding when Semantic Proximity search is active
  useEffect(() => {
    const trimmed = filters.query.trim();
    if (!filters.semanticMode || trimmed.length < 2) {
      setQueryVector(undefined);
      setCloudProximityIds(null);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const vec = await computeCargoEmbedding({ text: trimmed, idToken });
      if (cancelled) return;
      setQueryVector(vec);

      if (idToken) {
        const res = await fetch("/api/proximity", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ queryVector: vec, limit: 16 }),
        }).catch(() => null);
        if (res?.ok && !cancelled) {
          const data = (await res.json()) as { ids?: string[] };
          if (data.ids && data.ids.length > 0) {
            setCloudProximityIds(data.ids);
          }
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [filters.query, filters.semanticMode, user]);

  // CRUD Mutators
  const persistItem = useCallback(
    async (item: CargoItem) => {
      setItems((prev) => {
        const idx = prev.findIndex((x) => x.id === item.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = item;
          return copy;
        }
        return [item, ...prev];
      });
      if (user) {
        await upsertCloudItem(user.uid, item);
      }
    },
    [user]
  );

  const removeItem = useCallback(
    async (item: CargoItem) => {
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      if (inspectedId === item.id) setInspectedId(null);
      if (stowTargetId === item.id) setStowTargetId(null);
      if (postEntryId === item.id) setPostEntryId(null);
      if (user) {
        await deleteCloudItem(user.uid, item);
      }
      pushToast(`הוסר מהנמל: "${item.title}"`, () => {
        persistItem(item);
      });
    },
    [inspectedId, persistItem, postEntryId, pushToast, stowTargetId, user]
  );

  const handleCreateCrate = useCallback(
    async (input: {
      name: string;
      parentId: string | null;
      color: SignalColorKey;
      shape: DockShapeKey;
    }) => {
      const now = Date.now();
      const crate: Crate = {
        id: `crate-${now}-${Math.random().toString(36).slice(2, 6)}`,
        name: input.name,
        parentId: input.parentId,
        color: input.color,
        shape: input.shape,
        order: crates.length,
        createdAt: now,
        updatedAt: now,
      };
      setCrates((prev) => [...prev, crate]);
      if (user) await upsertCloudCrate(user.uid, crate);
      pushToast(`נבנתה מכולה חדשה: "${crate.name}"`);
      return crate;
    },
    [crates.length, pushToast, user]
  );

  const handleDeleteCrate = useCallback(
    async (crateId: string) => {
      const target = crates.find((c) => c.id === crateId);
      if (!target) return;
      setCrates((prev) =>
        prev
          .filter((c) => c.id !== crateId)
          .map((c) =>
            c.parentId === crateId ? { ...c, parentId: target.parentId } : c
          )
      );
      setItems((prev) =>
        prev.map((item) =>
          item.crateIds.includes(crateId)
            ? { ...item, crateIds: item.crateIds.filter((id) => id !== crateId) }
            : item
        )
      );
      if (filters.crateId === crateId) {
        setFilters((f) => ({ ...f, crateId: null }));
      }
      if (user) await deleteCloudCrate(user.uid, crateId);
      pushToast(`המכולה "${target.name}" הוסרה`);
    },
    [crates, filters.crateId, pushToast, user]
  );

  const handleStowCargoInCrate = useCallback(
    async (crateId: string, cargoId: string) => {
      const item = items.find((i) => i.id === cargoId);
      const crate = crates.find((c) => c.id === crateId);
      if (!item || !crate) return;
      if (item.crateIds.includes(crateId)) {
        pushToast(`כבר מאוחסן במכולה "${crate.name}"`);
        return;
      }
      const prevCrateIds = item.crateIds;
      const updated: CargoItem = {
        ...item,
        crateIds: [...item.crateIds, crateId],
        updatedAt: Date.now(),
      };
      await persistItem(updated);
      pushToast(`הועמס במלגזה אל "${crate.name}"`, () => {
        persistItem({ ...updated, crateIds: prevCrateIds });
      });
    },
    [crates, items, persistItem, pushToast]
  );

  const handleToggleCrateForItem = useCallback(
    async (item: CargoItem, crateId: string) => {
      const exists = item.crateIds.includes(crateId);
      const updated: CargoItem = {
        ...item,
        crateIds: exists
          ? item.crateIds.filter((id) => id !== crateId)
          : [...item.crateIds, crateId],
        updatedAt: Date.now(),
      };
      await persistItem(updated);
    },
    [persistItem]
  );

  // Background AI Vision + 768d Vector Indexing
  const enrichItemInBackground = useCallback(
    async (baseItem: CargoItem, imageBlob?: Blob | null) => {
      setActivity({
        state: "indexing",
        label: `מבצע אינדוקס קרבה: "${baseItem.title.slice(0, 18)}"...`,
      });

      const vision = await analyzeCargoWithFirebaseAI({
        title: baseItem.title,
        kind: baseItem.kind,
        imageBlob,
        textContext: baseItem.quoteText || baseItem.linkMeta?.excerpt || undefined,
      });

      const mergedTags = Array.from(
        new Set([...baseItem.tags, ...(vision?.suggestedTags ?? [])])
      );
      const mergedCreators =
        vision?.detectedCreator && baseItem.creatorNames.length === 0
          ? [vision.detectedCreator]
          : baseItem.creatorNames;
      const aiSummary =
        vision?.aiSummary ??
        baseItem.aiSummary ??
        `${baseItem.kind} cargo: ${baseItem.title} ${mergedTags.join(" ")}`;

      const textForEmbedding = [
        baseItem.title,
        baseItem.quoteText,
        aiSummary,
        ...mergedCreators,
        ...mergedTags,
      ]
        .filter(Boolean)
        .join(" ");

      const idToken = user ? await user.getIdToken().catch(() => null) : null;
      const vectorPreview = await computeCargoEmbedding({
        text: textForEmbedding,
        idToken,
        itemId: baseItem.id,
      });

      setItems((prev) => {
        const latest = prev.find((x) => x.id === baseItem.id) ?? baseItem;
        const enriched: CargoItem = {
          ...latest,
          tags: Array.from(new Set([...latest.tags, ...mergedTags])),
          creatorNames:
            latest.creatorNames.length > 0 ? latest.creatorNames : mergedCreators,
          aiSummary,
          searchTokens: buildSearchTokens([
            latest.title,
            latest.quoteText,
            aiSummary,
            ...latest.creatorNames,
            ...mergedTags,
          ]),
          vectorPreview,
          updatedAt: Date.now(),
        };
        if (user) {
          void upsertCloudItem(user.uid, enriched);
        }
        return prev.map((x) => (x.id === baseItem.id ? enriched : x));
      });

      setActivity({
        state: user ? "docked" : "idle",
        label: user ? "מסונכרן לענן · Cloud Synced" : "המטען נפרק ואונדקס · Berthed",
      });
    },
    [user]
  );

  // Multi-File Image Intake (Drag-Drop, Paste, or Picker)
  const handleIntakeFiles = useCallback(
    async (
      files: File[],
      meta?: {
        creatorNames?: string[];
        tags?: string[];
        crateIds?: string[];
        sourceUrl?: string | null;
      },
      fromSheet = false
    ): Promise<CargoItem | null> => {
      if (files.length === 0) return null;
      setArrivalSignal((n) => n + 1);
      setActivity({
        state: "loading",
        label: `אוניית משא פורקת ${files.length} תמונות...`,
        count: files.length,
      });

      const defaultCrates =
        meta?.crateIds ??
        (filters.crateId && filters.crateId !== "__unsorted__"
          ? [filters.crateId]
          : []);

      let lastCreated: CargoItem | null = null;

      for (const file of files) {
        try {
          const now = Date.now();
          const itemId = `cargo-${now}-${Math.random().toString(36).slice(2, 7)}`;
          const processed = await processImageOnClient(file);

          let storagePath: string | null = null;
          let downloadUrl: string;
          let thumbUrl: string;

          if (user) {
            const uploaded = await uploadCargoAssetsToCloud({
              uid: user.uid,
              itemId,
              originalFile: file,
              thumbBlob: processed.thumbBlob,
            });
            storagePath = uploaded.storagePath;
            downloadUrl = uploaded.downloadUrl;
            thumbUrl = uploaded.thumbUrl;
          } else {
            downloadUrl = await fileToDataUrl(file);
            thumbUrl = processed.thumbDataUrl;
          }

          const cleanTitle =
            file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() ||
            "מטען חזותי חדש";

          const newItem: CargoItem = {
            id: itemId,
            kind: "image",
            title: cleanTitle,
            creatorIds: [],
            creatorNames: meta?.creatorNames ?? [],
            sourceUrl: meta?.sourceUrl ?? null,
            tags: meta?.tags ?? [],
            crateIds: defaultCrates,
            storagePath,
            downloadUrl,
            thumbUrl,
            fileName: file.name,
            width: processed.width,
            height: processed.height,
            dominantColors: processed.dominantColors,
            searchTokens: buildSearchTokens([
              cleanTitle,
              ...(meta?.creatorNames ?? []),
              ...(meta?.tags ?? []),
            ]),
            vectorPreview: deterministicFeatureVector(cleanTitle, 768),
            createdAt: now,
            updatedAt: now,
          };

          await persistItem(newItem);
          lastCreated = newItem;
          setLatestCargoTitle(cleanTitle);
          void enrichItemInBackground(newItem, processed.thumbBlob);
        } catch {
          pushToast(`שגיאה בעיבוד הקובץ "${file.name}".`);
        }
      }

      if (lastCreated && !fromSheet) {
        setPostEntryId(lastCreated.id);
      }
      return lastCreated;
    },
    [enrichItemInBackground, filters.crateId, persistItem, pushToast, user]
  );

  // Structured / Pasted Link, Quote, Book Intake
  const handleAddStructuredCargo = useCallback(
    async (
      payload: {
        kind: Exclude<CargoKind, "image">;
        title: string;
        creatorNames: string[];
        sourceUrl: string | null;
        tags: string[];
        crateIds: string[];
        quoteText?: string;
        bookYear?: string;
        bookCoverUrl?: string;
      },
      fromSheet = false
    ): Promise<CargoItem | null> => {
      const now = Date.now();
      const itemId = `cargo-${now}-${Math.random().toString(36).slice(2, 7)}`;
      setArrivalSignal((n) => n + 1);

      let finalTitle = payload.title;
      let linkMeta: CargoItem["linkMeta"] = null;
      let creatorNames = payload.creatorNames;

      if (payload.kind === "link" && payload.sourceUrl) {
        setActivity({ state: "loading", label: "מחלץ נתוני קישור לרציף..." });
        const unfurlRes = await fetch("/api/unfurl", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: payload.sourceUrl }),
        }).catch(() => null);

        if (unfurlRes?.ok) {
          const meta = (await unfurlRes.json()) as {
            title?: string;
            siteName?: string;
            excerpt?: string | null;
            previewImage?: string | null;
            author?: string | null;
          };
          if (meta.title && payload.title === payload.sourceUrl) {
            finalTitle = meta.title;
          }
          linkMeta = {
            siteName: meta.siteName ?? null,
            excerpt: meta.excerpt ?? null,
            previewImage: meta.previewImage ?? null,
          };
          if (meta.author && creatorNames.length === 0) {
            creatorNames = [meta.author];
          }
        }
      }

      const summarySource = [
        finalTitle,
        payload.quoteText,
        linkMeta?.excerpt,
        ...creatorNames,
        ...payload.tags,
      ]
        .filter(Boolean)
        .join(" ");

      const newItem: CargoItem = {
        id: itemId,
        kind: payload.kind,
        title: finalTitle,
        creatorIds: [],
        creatorNames,
        sourceUrl: payload.sourceUrl,
        tags: payload.tags,
        crateIds: payload.crateIds,
        quoteText: payload.quoteText ?? null,
        bookMeta:
          payload.kind === "book"
            ? {
                author: creatorNames[0] ?? null,
                year: payload.bookYear ?? null,
                coverUrl: payload.bookCoverUrl ?? null,
              }
            : null,
        linkMeta,
        dominantColors:
          payload.kind === "quote"
            ? ["#F96928", "#090A0C"]
            : payload.kind === "book"
            ? ["#C6BAFF", "#090A0C"]
            : ["#DBFA38", "#090A0C"],
        searchTokens: buildSearchTokens([
          finalTitle,
          payload.quoteText,
          ...creatorNames,
          ...payload.tags,
        ]),
        vectorPreview: deterministicFeatureVector(summarySource, 768),
        createdAt: now,
        updatedAt: now,
      };

      await persistItem(newItem);
      setLatestCargoTitle(finalTitle);
      if (!fromSheet) {
        setPostEntryId(itemId);
      }
      void enrichItemInBackground(newItem, null);
      return newItem;
    },
    [enrichItemInBackground, persistItem]
  );

  // Global Cmd+V Clipboard Intake (Image, Link, Quote)
  useGlobalCargoIntake({
    onPasteFiles: (files) => {
      void handleIntakeFiles(files, undefined, false);
    },
    onPasteLink: (url) => {
      void handleAddStructuredCargo(
        {
          kind: "link",
          title: url,
          creatorNames: [],
          sourceUrl: url,
          tags: [],
          crateIds:
            filters.crateId && filters.crateId !== "__unsorted__"
              ? [filters.crateId]
              : [],
        },
        false
      );
    },
    onPasteQuote: (text) => {
      void handleAddStructuredCargo(
        {
          kind: "quote",
          title: truncateSmart(text, 56),
          creatorNames: [],
          sourceUrl: null,
          tags: [],
          crateIds:
            filters.crateId && filters.crateId !== "__unsorted__"
              ? [filters.crateId]
              : [],
          quoteText: text,
        },
        false
      );
    },
  });

  // Save / Delete Favorite Designers & People
  const handleSavePerson = useCallback(
    async (person: Person) => {
      setPeople((prev) => {
        const idx = prev.findIndex((p) => p.id === person.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = person;
          return copy;
        }
        return [person, ...prev];
      });
      if (user) await upsertCloudPerson(user.uid, person);
      pushToast(`נשמר בצוות הנמל: "${person.name}"`);
    },
    [pushToast, user]
  );

  const handleDeletePerson = useCallback(
    async (personId: string) => {
      const target = people.find((p) => p.id === personId);
      setPeople((prev) => prev.filter((p) => p.id !== personId));
      if (user) await deleteCloudPerson(user.uid, personId);
      if (target) pushToast(`הוסר מצוות הנמל: "${target.name}"`);
    },
    [people, pushToast, user]
  );

  const handleClearSynthetic = useCallback(async () => {
    const synthItems = items.filter((i) => i.synthetic);
    const synthPeople = people.filter((p) => p.synthetic);
    setItems((prev) => prev.filter((i) => !i.synthetic));
    setPeople((prev) => prev.filter((p) => !p.synthetic));
    if (user) {
      await Promise.all([
        ...synthItems.map((i) => deleteCloudItem(user.uid, i)),
        ...synthPeople.map((p) => deleteCloudPerson(user.uid, p.id)),
      ]);
    }
    pushToast("פריטי ההדגמה נוקו מהרציף");
  }, [items, people, pushToast, user]);

  // Derived Maps & Counts
  const cratesById = useMemo(
    () => new Map(crates.map((c) => [c.id, c])),
    [crates]
  );

  const directCountsByCrate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of items) {
      for (const cid of item.crateIds) {
        map[cid] = (map[cid] ?? 0) + 1;
      }
    }
    return map;
  }, [items]);

  const unsortedCount = useMemo(
    () => items.filter((i) => i.crateIds.length === 0).length,
    [items]
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      for (const t of item.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag);
  }, [items]);

  const allCreators = useMemo(() => {
    const set = new Set<string>();
    for (const p of people) set.add(p.name);
    for (const i of items) for (const c of i.creatorNames) set.add(c);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items, people]);

  const visibleCargo = useMemo(() => {
    const base = filterAndRankCargo(items, crates, filters, queryVector);
    if (cloudProximityIds && cloudProximityIds.length > 0 && filters.semanticMode) {
      const rankMap = new Map(cloudProximityIds.map((id, idx) => [id, idx]));
      return [...base].sort((a, b) => {
        const ra = rankMap.get(a.id) ?? 999;
        const rb = rankMap.get(b.id) ?? 999;
        return ra - rb;
      });
    }
    return base;
  }, [cloudProximityIds, crates, filters, items, queryVector]);

  const inspectedItem = useMemo(
    () => items.find((i) => i.id === inspectedId) ?? null,
    [inspectedId, items]
  );

  const stowTargetItem = useMemo(
    () => items.find((i) => i.id === stowTargetId) ?? null,
    [items, stowTargetId]
  );

  const postEntryItem = useMemo(
    () => items.find((i) => i.id === postEntryId) ?? null,
    [items, postEntryId]
  );

  const similarToInspected = useMemo(() => {
    if (!inspectedItem) return [];
    return items
      .filter((cand) => cand.id !== inspectedItem.id)
      .map((cand) => ({
        cand,
        score: scoreCargoProximity(inspectedItem, cand),
      }))
      .filter((x) => x.score > 0.05)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4)
      .map((x) => x.cand);
  }, [inspectedItem, items]);

  const proximityAnchorItem = useMemo(
    () =>
      filters.proximityAnchorId
        ? items.find((i) => i.id === filters.proximityAnchorId) ?? null
        : null,
    [filters.proximityAnchorId, items]
  );

  const crateStripCards = useMemo(() => {
    if (filters.crateId === "__unsorted__") return [];
    return crates.filter((c) => (c.parentId ?? null) === (filters.crateId ?? null));
  }, [crates, filters.crateId]);

  const activeCrateBreadcrumb = useMemo(
    () =>
      filters.crateId && filters.crateId !== "__unsorted__"
        ? getCratePath(crates, filters.crateId)
        : [],
    [crates, filters.crateId]
  );

  const hasSyntheticCargo = useMemo(
    () => items.some((i) => i.synthetic) || people.some((p) => p.synthetic),
    [items, people]
  );

  const handleSignIn = async () => {
    const fb = getFirebaseClient();
    if (!fb) return;
    try {
      await signInWithPopup(fb.auth, fb.googleProvider);
    } catch {
      pushToast("ההתחברות בוטלה או שהדומיין טרם אושר ב־Firebase Auth.");
    }
  };

  const handleSignOut = async () => {
    const fb = getFirebaseClient();
    if (!fb) return;
    await signOut(fb.auth);
    setActivity({ state: "idle", label: "נמל מקומי · Local Harbor" });
  };

  return (
    <div className="flex min-h-dvh w-full bg-[var(--harbor-bg)] text-[var(--harbor-ink)]">
      {/* Global Drag & Drop Overhead Gantry Crane */}
      <GantryCraneDropzone
        activeCrateName={
          filters.crateId && filters.crateId !== "__unsorted__"
            ? cratesById.get(filters.crateId)?.name ?? null
            : null
        }
        onDropFiles={(files) => {
          void handleIntakeFiles(files, undefined, false);
        }}
      />

      {/* Starboard (Right in RTL) Nested Crates Taskbar */}
      <CrateSidebar
        crates={crates}
        itemCountsByCrate={directCountsByCrate}
        totalItems={items.length}
        unsortedCount={unsortedCount}
        peopleCount={people.length}
        hasSyntheticCargo={hasSyntheticCargo}
        activeView={activeView}
        selectedCrateId={filters.crateId}
        onSelectAll={() => {
          setActiveView("bay");
          setFilters((f) => ({ ...f, crateId: null, proximityAnchorId: null }));
        }}
        onSelectUnsorted={() => {
          setActiveView("bay");
          setFilters((f) => ({
            ...f,
            crateId: "__unsorted__",
            proximityAnchorId: null,
          }));
        }}
        onSelectPeople={() => setActiveView("people")}
        onSelectCrate={(crateId) => {
          setActiveView("bay");
          setFilters((f) => ({ ...f, crateId, proximityAnchorId: null }));
        }}
        onCreateCrate={handleCreateCrate}
        onDeleteCrate={handleDeleteCrate}
        onDropCargoOnCrate={handleStowCargoInCrate}
        onClearSynthetic={handleClearSynthetic}
        desktopVisible={desktopSidebarVisible}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      {/* Main Harbor Deck */}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-10">
        {/* Sticky Helm Bar */}
        <header className="sticky top-0 z-40 border-b border-[var(--harbor-line)] bg-[var(--harbor-bg)]/92 px-4 py-2.5 backdrop-blur-md sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDesktopSidebarVisible((v) => !v)}
                title="הצג/הסתר סרגל מכולות (Cmd+B)"
                aria-label="הצג או הסתר סרגל מכולות"
                className="hidden lg:flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-berth)] text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                <PanelRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="פתח תפריט מכולות"
                className="flex lg:hidden h-11 w-11 items-center justify-center rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-berth)] text-[var(--harbor-ink)] cursor-pointer"
              >
                <FolderTree className="h-5 w-5 text-[var(--signal-buoy)]" />
              </button>
            </div>

            <div className="min-w-0 flex-1 max-w-3xl">
              <HelmSearchControls
                filters={filters}
                advancedOpen={advancedOpen}
                onToggleAdvanced={() => setAdvancedOpen((v) => !v)}
                onChange={(next) => {
                  if (activeView !== "bay") setActiveView("bay");
                  setFilters(next);
                }}
                searchInputRef={searchInputRef}
              />
            </div>

            <HarborStatusShip
              activity={activity}
              firebaseReady={isFirebaseConfigured}
              userEmail={user?.email ?? null}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
            />

            <button
              type="button"
              onClick={() => setLoadSheetOpen(true)}
              className="hidden sm:inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-xl bg-[var(--signal-buoy)] px-4 text-xs font-extrabold text-[#090A0C] transition hover:brightness-105 cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.6]" />
              <span>פריקת מטען · Load</span>
            </button>
          </div>
        </header>

        {/* Primary Content Area */}
        <main
          id="cargo-bay-main"
          className="mx-auto w-full max-w-[1680px] flex-1 px-4 pt-5 sm:px-6"
        >
          {activeView !== "people" && (advancedOpen || proximityAnchorItem) && (
            <div className="mb-5">
              <AdvancedFilterDrawer
                open={advancedOpen}
                filters={filters}
                allTags={allTags}
                allCreators={allCreators}
                crates={crates}
                proximityAnchorItem={proximityAnchorItem}
                onChange={(next) => setFilters(next)}
                onReset={() => setFilters(INITIAL_FILTERS)}
              />
            </div>
          )}

          {activeView === "people" ? (
            <CrewRosterView
              people={people}
              items={items}
              crates={crates}
              onSavePerson={handleSavePerson}
              onDeletePerson={handleDeletePerson}
              onFilterBayByCreator={(creatorName) => {
                setActiveView("bay");
                setFilters((f) => ({ ...f, creatorName }));
              }}
            />
          ) : (
            <div className="space-y-6">
              {/* Living Harbor Pier Stage (Incoming Ships & Crane Container Drop) */}
              {!filters.crateId && !filters.query && !proximityAnchorItem && (
                <HarborPierStage
                  totalContainers={items.length}
                  totalCrates={crates.length}
                  unsortedCount={unsortedCount}
                  arrivalSignal={arrivalSignal}
                  latestCargoTitle={latestCargoTitle}
                  onLoadCargo={() => setLoadSheetOpen(true)}
                  onSelectUnsorted={() =>
                    setFilters((f) => ({ ...f, crateId: "__unsorted__" }))
                  }
                  onDispatchShip={() => {
                    setArrivalSignal((n) => n + 1);
                    setActivity({
                      state: "loading",
                      label: "אוניית מכולות נכנסת לרציף 01...",
                    });
                    window.setTimeout(() => {
                      setActivity({
                        state: user ? "docked" : "idle",
                        label: user
                          ? "מסונכרן לענן · Cloud Synced"
                          : "הנמל מוכן · Harbor Ready",
                      });
                    }, 1600);
                  }}
                />
              )}

              {/* Berth Heading + Crate Breadcrumb */}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  {activeCrateBreadcrumb.length > 0 ? (
                    <nav
                      aria-label="נתיב מכולות"
                      className="mb-1.5 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-[var(--harbor-ink-secondary)]"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setFilters((f) => ({ ...f, crateId: null }))
                        }
                        className="hover:text-[var(--harbor-ink)] cursor-pointer"
                      >
                        כל המטען
                      </button>
                      {activeCrateBreadcrumb.map((crumb) => (
                        <React.Fragment key={crumb.id}>
                          <ChevronLeft className="h-3.5 w-3.5 text-[var(--harbor-ink-muted)]" />
                          <button
                            type="button"
                            onClick={() =>
                              setFilters((f) => ({ ...f, crateId: crumb.id }))
                            }
                            className="hover:text-[var(--harbor-ink)] cursor-pointer"
                          >
                            {crumb.name}
                          </button>
                        </React.Fragment>
                      ))}
                    </nav>
                  ) : null}

                  <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-[-0.02em] text-[var(--harbor-ink)]">
                    {filters.crateId === "__unsorted__"
                      ? "רציף מיון · Unsorted Berth"
                      : activeCrateBreadcrumb.at(-1)?.name ??
                        "רציף המטען · Cargo Bay"}
                  </h1>
                </div>

                <span className="tabular-nums rounded-full border border-[var(--harbor-line)] bg-[var(--harbor-hull)] px-3 py-1 font-mono text-xs font-medium text-[var(--harbor-ink-secondary)]">
                  {visibleCargo.length} פריטי מטען מוצגים · {visibleCargo.length} BERTHED
                </span>
              </div>

              {/* Notched Reference-2 Crate & Sub-Crate Strip */}
              {crateStripCards.length > 0 && !filters.query && !proximityAnchorItem && (
                <section aria-label="מכולות ותת־מכולות">
                  <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3 sm:overflow-x-auto sm:pb-2">
                    {crateStripCards.map((crate) => {
                      const subCount = crates.filter(
                        (c) => c.parentId === crate.id
                      ).length;
                      const treeIds = getDescendantCrateIds(crates, crate.id);
                      const count = items.filter((i) =>
                        i.crateIds.some((cid) => treeIds.includes(cid))
                      ).length;
                      return (
                        <NotchedCrateCard
                          key={crate.id}
                          crate={crate}
                          itemCount={count}
                          subcrateCount={subCount}
                          active={filters.crateId === crate.id}
                          onSelect={(cid) =>
                            setFilters((f) => ({
                              ...f,
                              crateId: f.crateId === cid ? null : cid,
                            }))
                          }
                          onDropCargo={handleStowCargoInCrate}
                        />
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Cargo Bay Grid / Masonry */}
              {!hydrated ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="h-64 animate-pulse rounded-[18px] border border-[var(--harbor-line)] bg-[var(--harbor-berth)]"
                    />
                  ))}
                </div>
              ) : visibleCargo.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--harbor-line-strong)] bg-[var(--harbor-hull)] px-6 py-16 text-center corrugated-ribs">
                  <ContainerShipSvg className="h-12 w-24" />
                  <h2 className="mt-4 text-lg font-extrabold text-[var(--harbor-ink)]">
                    אין מטען עוגן בתצוגה זו · No Cargo Berthed
                  </h2>
                  <p className="mt-1.5 max-w-md text-sm text-[var(--harbor-ink-secondary)]">
                    גרור תמונות לכל מקום להפעלת מנוף השער, הקש Cmd+V להדבקת צילומי מסך, קישורים או ציטוטים, או נקה סינון פעיל.
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setLoadSheetOpen(true)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--signal-buoy)] px-4 text-sm font-extrabold text-[#090A0C] cursor-pointer"
                    >
                      <Upload className="h-4 w-4" />
                      <span>פריקת מטען · Load Cargo</span>
                    </button>
                    {(filters.query ||
                      filters.crateId ||
                      filters.kinds.length > 0 ||
                      filters.tags.length > 0 ||
                      filters.creatorName ||
                      filters.colorFamily ||
                      filters.proximityAnchorId) && (
                      <button
                        type="button"
                        onClick={() => setFilters(INITIAL_FILTERS)}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] px-4 text-sm font-bold text-[var(--harbor-ink)] cursor-pointer"
                      >
                        איפוס סינון
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="columns-1 gap-4 sm:columns-2 xl:columns-3 2xl:columns-4">
                  {visibleCargo.map((item) => (
                    <CargoCard
                      key={item.id}
                      item={item}
                      cratesById={cratesById}
                      selected={inspectedId === item.id}
                      onSelect={(it) => setInspectedId(it.id)}
                      onOpenStowModal={(it) => {
                        setPostEntryId(null);
                        setStowTargetId(it.id);
                      }}
                      onDownload={(it) => {
                        downloadCargoOriginal(it);
                        pushToast(`מוריד תמונה מקורית: "${it.title}"`);
                      }}
                      onFindSimilar={(it) =>
                        setFilters((f) => ({
                          ...f,
                          proximityAnchorId: it.id,
                          crateId: null,
                        }))
                      }
                      onFilterByTag={(tag) =>
                        setFilters((f) => ({
                          ...f,
                          tags: f.tags.includes(tag) ? f.tags : [...f.tags, tag],
                        }))
                      }
                      onFilterByCreator={(creatorName) =>
                        setFilters((f) => ({ ...f, creatorName }))
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Cargo Bill-of-Lading Inspector Sheet */}
      <CargoInspectorSheet
        key={inspectedItem?.id ?? "closed"}
        item={inspectedItem}
        crates={crates}
        people={people}
        similarItems={similarToInspected}
        onClose={() => setInspectedId(null)}
        onUpdateItem={(updated) => {
          persistItem(updated);
          void enrichItemInBackground(updated, null);
        }}
        onDeleteItem={removeItem}
        onDownload={(it) => {
          downloadCargoOriginal(it);
          pushToast(`מוריד תמונה מקורית: "${it.title}"`);
        }}
        onOpenStowModal={(it) => setStowTargetId(it.id)}
        onSelectSimilar={(sim) => setInspectedId(sim.id)}
        onFilterBayBySimilar={(it) => {
          setInspectedId(null);
          setFilters((f) => ({ ...f, proximityAnchorId: it.id, crateId: null }));
        }}
        onQuickAddPerson={(c) => {
          const now = Date.now();
          handleSavePerson({
            id: `person-${now}-${Math.random().toString(36).slice(2, 6)}`,
            name: c.name,
            role: c.role || "מעצב / יוצר · Creator",
            externalUrl: c.externalUrl || null,
            wikidataId: c.wikidataId || null,
            color: SIGNAL_COLOR_KEYS[people.length % SIGNAL_COLOR_KEYS.length],
            shape: DOCK_SHAPE_KEYS[people.length % DOCK_SHAPE_KEYS.length],
            tags: [],
            crateIds:
              filters.crateId && filters.crateId !== "__unsorted__"
                ? [filters.crateId]
                : [],
            createdAt: now,
            updatedAt: now,
          });
        }}
      />

      {/* Load Cargo Sheet (with post-entry "הוסף למכולה" screen) */}
      <LoadCargoSheet
        open={loadSheetOpen}
        defaultCrateId={filters.crateId}
        crates={crates}
        people={people}
        onClose={() => setLoadSheetOpen(false)}
        onUploadFiles={(files, meta) => handleIntakeFiles(files, meta, true)}
        onAddStructuredCargo={(payload) =>
          handleAddStructuredCargo(payload, true)
        }
        onOpenStowModal={(createdItem) => setStowTargetId(createdItem.id)}
        onOpenCrewComposer={() => setActiveView("people")}
      />

      {/* Post-Entry Quay Landing Banner (for Cmd+V Paste & Drag-and-Drop) with "הוסף למכולה" */}
      <PostEntryDockBanner
        item={postEntryItem}
        cratesById={cratesById}
        onOpenStowModal={(it) => {
          setPostEntryId(null);
          setStowTargetId(it.id);
        }}
        onInspect={(it) => setInspectedId(it.id)}
        onDismiss={() => setPostEntryId(null)}
      />

      {/* Quick-Stow "הוסף למכולה" Modal */}
      <StowToCrateModal
        item={stowTargetItem}
        crates={crates}
        onClose={() => setStowTargetId(null)}
        onToggleCrateForItem={handleToggleCrateForItem}
        onCreateCrateAndStow={async (targetItem, input) => {
          const built = await handleCreateCrate(input);
          if (built) {
            await handleToggleCrateForItem(targetItem, built.id);
          }
        }}
      />

      {/* Mobile Bottom Navigation Bar (5 thumb-friendly items with Icon + Hebrew Label) */}
      <nav
        aria-label="ניווט נייד"
        className="fixed bottom-0 left-0 right-0 z-50 grid grid-cols-5 border-t border-[var(--harbor-line-strong)] bg-[var(--harbor-hull)]/95 px-2 pt-1.5 pb-safe backdrop-blur-md lg:hidden"
      >
        <button
          type="button"
          onClick={() => {
            setActiveView("bay");
            setFilters((f) => ({ ...f, crateId: null }));
          }}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-bold ${
            activeView === "bay" && !filters.crateId
              ? "text-[var(--signal-buoy)]"
              : "text-[var(--harbor-ink-secondary)]"
          }`}
        >
          <Layers className="h-4 w-4" />
          <span>רציף</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileSidebarOpen(true)}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-bold ${
            filters.crateId
              ? "text-[var(--signal-buoy)]"
              : "text-[var(--harbor-ink-secondary)]"
          }`}
        >
          <FolderTree className="h-4 w-4" />
          <span>מכולות</span>
        </button>

        <button
          type="button"
          onClick={() => setLoadSheetOpen(true)}
          aria-label="פריקת מטען"
          className="mx-auto flex min-h-[48px] w-16 flex-col items-center justify-center gap-0.5 rounded-2xl bg-[var(--signal-buoy)] text-[11px] font-extrabold text-[#090A0C]"
        >
          <Plus className="h-4 w-4 stroke-[2.6]" />
          <span>פריקה</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveView("bay");
            window.scrollTo({ top: 0, behavior: "smooth" });
            searchInputRef.current?.focus();
          }}
          className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-bold text-[var(--harbor-ink-secondary)]"
        >
          <Search className="h-4 w-4" />
          <span>חיפוש</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView("people")}
          className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl text-[11px] font-bold ${
            activeView === "people"
              ? "text-[var(--signal-buoy)]"
              : "text-[var(--harbor-ink-secondary)]"
          }`}
        >
          <Users className="h-4 w-4" />
          <span>צוות</span>
        </button>
      </nav>

      {/* Accessible Non-Blocking Toast with Undo */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-[110] flex items-center gap-3 rounded-2xl border border-[var(--harbor-line-strong)] bg-[#151922] px-4 py-3 text-xs font-semibold text-[var(--harbor-ink)] shadow-[var(--shadow-sheet)]"
        >
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[var(--signal-buoy)] px-2.5 py-1 text-[11px] font-extrabold text-[#090A0C] cursor-pointer"
            >
              <Undo2 className="h-3 w-3" />
              <span>בטל</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
