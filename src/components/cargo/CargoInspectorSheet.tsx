"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useModalDialog } from "@/hooks/useModalDialog";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  ImagePlus,
  Layers,
  MapPin,
  Maximize2,
  Pencil,
  Plus,
  Radar,
  Sparkles,
  ImageOff,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import type { CargoImage, CargoItem, Crate, Person } from "@/lib/types";
import { formatCoordsDMS } from "@/lib/world-atlas";
import {
  fileBadge,
  getCratePath,
  rankSuggestedCreators,
  rankSuggestedTags,
  resolveCargoVideo,
  type CargoVideoSource,
} from "@/lib/dock-utils";
import {
  MAX_EXTRA_IMAGES,
  applyCargoImages,
  cargoImageFullUrls,
  cargoImageThumbUrls,
  getCargoImages,
  isImageFile,
  previewCandidates,
} from "@/lib/image-processing";
import { CargoImg } from "@/components/cargo/CargoImg";
import { CreatorTypeahead } from "@/components/cargo/CreatorTypeahead";
import { LocationField } from "@/components/cargo/LocationField";
import { CrateTree } from "@/components/cargo/StowToCrateModal";
import { MiniUnitIcon } from "@/components/harbor/CargoUnits";
import { TagField, TagPill } from "@/components/harbor/TagPill";

const KIND_LABEL: Record<CargoItem["kind"], string> = {
  image: "תמונה",
  quote: "ציטוט",
  book: "ספר",
  link: "קישור",
  file: "קובץ",
};

function resolveItemFullImages(item: CargoItem): string[] {
  if (item.kind === "file") return [];
  return [...new Set([...cargoImageFullUrls(item), ...previewCandidates(item)])];
}

function isPdfItem(item: CargoItem): boolean {
  return Boolean(
    item.downloadUrl &&
      (item.mimeType === "application/pdf" || fileBadge(item).ext === "pdf")
  );
}

const unfurlVideoCache = new Map<string, CargoVideoSource | null>();

function shouldProbeLinkVideo(rawUrl: string, syncVideo: CargoVideoSource | null): boolean {
  if (!syncVideo) return true;
  // Vimeo unlisted links may carry a required privacy hash in oEmbed; X links may upgrade to native MP4
  return syncVideo.provider === "Vimeo" || syncVideo.provider === "X";
}

function CargoVideoPlayer({
  video,
  title,
  poster,
  fullscreen = false,
  onFullscreen,
}: {
  video: CargoVideoSource;
  title: string;
  poster?: string | null;
  fullscreen?: boolean;
  onFullscreen?: () => void;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const useIframe = video.kind === "iframe" || (failedSrc === video.src && Boolean(video.fallbackIframeSrc));
  const iframeSrc = video.kind === "iframe" ? video.src : video.fallbackIframeSrc;
  const vertical = video.aspect === "9/16" || video.aspect === "4/5";

  if (!useIframe) {
    return (
      <div
        onClick={fullscreen ? (e) => e.stopPropagation() : undefined}
        className={
          fullscreen
            ? "relative flex max-h-[86dvh] w-[min(94vw,1160px)] items-center justify-center"
            : "group relative overflow-hidden rounded-2xl bg-black"
        }
      >
        <video
          key={video.src}
          src={video.src}
          poster={poster ?? undefined}
          controls
          playsInline
          autoPlay={fullscreen}
          preload="metadata"
          onError={() => {
            if (video.fallbackIframeSrc) setFailedSrc(video.src);
          }}
          className={
            fullscreen
              ? "max-h-[86dvh] max-w-[94vw] rounded-xl bg-black shadow-2xl"
              : "max-h-[58vh] w-full rounded-2xl bg-black"
          }
        />
        {!fullscreen && onFullscreen && (
          <button
            type="button"
            onClick={onFullscreen}
            aria-label="מסך מלא"
            className="absolute top-2.5 end-2.5 inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-3 text-xs font-semibold text-white opacity-90 backdrop-blur-sm transition hover:bg-black/95 cursor-pointer"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>הגדל</span>
          </button>
        )}
      </div>
    );
  }

  if (!iframeSrc) return null;

  const aspectClass =
    video.aspect === "9/16"
      ? "aspect-[9/16]"
      : video.aspect === "4/5"
      ? "aspect-[4/5]"
      : "aspect-video";

  return (
    <div
      onClick={fullscreen ? (e) => e.stopPropagation() : undefined}
      className={
        fullscreen
          ? `relative overflow-hidden rounded-2xl bg-black shadow-2xl ${
              vertical ? `${aspectClass} h-[84dvh] max-w-[92vw]` : "aspect-video w-[min(92vw,1180px)] max-h-[84dvh]"
            }`
          : `relative overflow-hidden rounded-2xl bg-black ${
              vertical ? `mx-auto ${aspectClass} max-h-[62vh] w-full max-w-[340px]` : "aspect-video w-full"
            }`
      }
    >
      <iframe
        key={iframeSrc}
        src={iframeSrc}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        className="h-full w-full border-0 bg-black"
      />
      {!fullscreen && onFullscreen && (
        <button
          type="button"
          onClick={onFullscreen}
          aria-label="מסך מלא"
          className="absolute top-2.5 end-2.5 z-10 inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-3 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-black/95 cursor-pointer"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span>הגדל</span>
        </button>
      )}
    </div>
  );
}

function FilePreview({
  item,
  onFullscreen,
}: {
  item: CargoItem;
  onFullscreen?: () => void;
}) {
  const src = item.downloadUrl ?? undefined;
  const mime = item.mimeType ?? "";
  const { ext, color } = fileBadge(item);
  if (src && mime.startsWith("video/")) {
    return (
      <video src={src} poster={item.thumbUrl ?? undefined} controls playsInline className="max-h-[56vh] w-full rounded-2xl bg-black" />
    );
  }
  if (src && mime.startsWith("audio/")) {
    return (
      <div className="rounded-2xl p-4" style={{ backgroundColor: color }}>
        <audio src={src} controls className="w-full" />
      </div>
    );
  }
  if (src && (mime === "application/pdf" || ext === "pdf")) {
    return (
      <div className="relative overflow-hidden rounded-2xl bg-white">
        <iframe src={src} title={item.title} className="h-[62vh] w-full bg-white" />
        <div className="absolute bottom-2.5 end-2.5 flex items-center gap-1.5">
          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-white/15 bg-black/80 px-3 text-xs font-semibold text-white transition hover:bg-black/95"
          >
            <span>פתח PDF</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          {onFullscreen && (
            <button
              type="button"
              onClick={onFullscreen}
              aria-label="מסך מלא"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 bg-black/80 px-3 text-xs font-semibold text-white transition hover:bg-black/95 cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>הגדל</span>
            </button>
          )}
        </div>
      </div>
    );
  }
  if (item.textExcerpt) {
    return (
      <pre dir="auto" className="max-h-[56vh] overflow-auto whitespace-pre-wrap rounded-2xl bg-[#F4F1EA] p-4 font-sans text-sm leading-relaxed text-[#1A1C20]">
        {item.textExcerpt}
      </pre>
    );
  }
  return (
    <div className="flex aspect-[16/9] items-center justify-center rounded-2xl bg-[#F4F1EA]">
      <span className="rounded-lg px-4 py-2 text-2xl font-black uppercase text-[#0B0C0E]" style={{ backgroundColor: color }}>
        {ext}
      </span>
    </div>
  );
}

interface CargoInspectorSheetProps {
  item: CargoItem | null;
  items: CargoItem[];
  areaItems: CargoItem[];
  crates: Crate[];
  people: Person[];
  similarItems: CargoItem[];
  onClose: () => void;
  onSelectItem: (id: string) => void;
  onSuggestTags: (item: CargoItem) => Promise<string[] | { error: string } | null>;
  onUpdateItem: (updated: CargoItem) => void;
  onUploadExtraImages: (itemId: string, files: File[]) => Promise<CargoImage[]>;
  onCleanupStoragePaths: (paths: string[]) => void;
  onDeleteItem: (item: CargoItem) => void;
  onDownload: (item: CargoItem) => void;
  onSelectSimilar: (item: CargoItem) => void;
  onFilterBayBySimilar: (item: CargoItem) => void;
  onFilterByTag: (tag: string) => void;
  onFilterByCreator: (creatorName: string) => void;
  onFilterByLocation: (locationLabel: string) => void;
  onNavigateToCrate: (crateId: string) => void;
  onQuickAddPerson: (creator: { name: string }) => void;
}

export function CargoInspectorSheet({
  item,
  items,
  areaItems,
  crates,
  people,
  similarItems,
  onClose,
  onSelectItem,
  onSuggestTags,
  onUpdateItem,
  onUploadExtraImages,
  onCleanupStoragePaths,
  onDeleteItem,
  onDownload,
  onSelectSimilar,
  onFilterBayBySimilar,
  onFilterByTag,
  onFilterByCreator,
  onFilterByLocation,
  onNavigateToCrate,
  onQuickAddPerson,
}: CargoInspectorSheetProps) {
  const [draft, setDraft] = useState<CargoItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestNote, setSuggestNote] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [slideIdx, setSlideIdx] = useState(0);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [dragOverImages, setDragOverImages] = useState(false);
  const [probedVideo, setProbedVideo] = useState<{ url: string; video: CargoVideoSource | null } | null>(null);
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);
  const extraImageInputRef = useRef<HTMLInputElement | null>(null);
  const pendingUploadedPathsRef = useRef<string[]>([]);

  const itemId = item?.id ?? null;
  const editing = draft !== null;

  const discardPendingUploads = useCallback(() => {
    if (pendingUploadedPathsRef.current.length > 0) {
      const paths = [...pendingUploadedPathsRef.current];
      pendingUploadedPathsRef.current = [];
      onCleanupStoragePaths(paths);
    }
  }, [onCleanupStoragePaths]);

  // Clean up uncommitted Storage uploads when switching items or unmounting
  useEffect(() => () => discardPendingUploads(), [discardPendingUploads, itemId]);

  // Reset edit/delete/slide state cleanly when navigating to another item without remounting sheet
  const [trackedItemId, setTrackedItemId] = useState<string | null>(itemId);
  if (trackedItemId !== itemId) {
    setTrackedItemId(itemId);
    setDraft(null);
    setConfirmDelete(false);
    setSuggestNote(null);
    setNoteOpen(false);
    setNoteDraft(item?.notes ?? "");
    setSlideIdx(0);
    if (
      fullscreen &&
      item &&
      !resolveCargoVideo(item) &&
      resolveItemFullImages(item).length === 0 &&
      !isPdfItem(item)
    ) {
      setFullscreen(false);
    }
  }

  const activeView = draft ?? item;
  const activeSourceUrl = activeView?.sourceUrl ?? null;
  const parentHost = typeof window !== "undefined" ? window.location.hostname : "localhost";
  const syncVideo = activeView ? resolveCargoVideo(activeView, { parentHost }) : null;

  useEffect(() => {
    if (!activeView || activeView.kind !== "link" || !activeSourceUrl) return;
    if (unfurlVideoCache.has(activeSourceUrl)) return;
    if (!shouldProbeLinkVideo(activeSourceUrl, syncVideo)) return;

    let cancelled = false;
    void fetch("/api/unfurl", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: activeSourceUrl }),
    })
      .then((res) => (res.ok ? (res.json() as Promise<{ video?: CargoVideoSource | null }>) : null))
      .then((json) => {
        const discovered = json?.video ?? null;
        unfurlVideoCache.set(activeSourceUrl, discovered);
        if (!cancelled) setProbedVideo({ url: activeSourceUrl, video: discovered });
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [activeSourceUrl, activeView, syncVideo]);

  useEffect(() => {
    const thumb = activeThumbRef.current;
    const strip = thumb?.parentElement;
    if (!strip || !thumb) return;
    const button = thumb.getBoundingClientRect();
    const track = strip.getBoundingClientRect();
    // Scroll the strip only; scrollIntoView can also pan the sheet or the page on iOS.
    strip.scrollBy({ left: button.left + button.width / 2 - track.left - track.width / 2 });
  }, [itemId, editing]);

  const areaIndex = useMemo(
    () => (item ? areaItems.findIndex((x) => x.id === item.id) : -1),
    [areaItems, item]
  );
  const hasAreaNav = areaItems.length > 1 && areaIndex >= 0;

  const goPrev = useCallback(() => {
    if (!hasAreaNav) return;
    const prevIdx = (areaIndex - 1 + areaItems.length) % areaItems.length;
    onSelectItem(areaItems[prevIdx].id);
  }, [areaIndex, areaItems, hasAreaNav, onSelectItem]);

  const goNext = useCallback(() => {
    if (!hasAreaNav) return;
    const nextIdx = (areaIndex + 1) % areaItems.length;
    onSelectItem(areaItems[nextIdx].id);
  }, [areaIndex, areaItems, hasAreaNav, onSelectItem]);

  const viewForKeys = draft ?? item;
  const slideCount = useMemo(
    () => (viewForKeys ? getCargoImages(viewForKeys).length : 0),
    [viewForKeys]
  );

  const addExtraFiles = useCallback(
    async (rawFiles: File[]) => {
      if (!item || uploadingImages) return;
      const imgFiles = rawFiles.filter(isImageFile);
      if (imgFiles.length === 0) return;
      setUploadingImages(true);
      try {
        const uploaded = await onUploadExtraImages(item.id, imgFiles);
        if (uploaded.length === 0) return;
        for (const u of uploaded) {
          if (u.storagePath) pendingUploadedPathsRef.current.push(u.storagePath);
        }
        setDraft((curr) => {
          if (!curr) return curr;
          const existing = getCargoImages(curr);
          const room = Math.max(0, MAX_EXTRA_IMAGES + 1 - existing.length);
          const accepted = uploaded.slice(0, room);
          const overflow = uploaded
            .slice(room)
            .map((u) => u.storagePath)
            .filter((p): p is string => Boolean(p));
          if (overflow.length > 0) {
            pendingUploadedPathsRef.current = pendingUploadedPathsRef.current.filter((p) => !overflow.includes(p));
            onCleanupStoragePaths(overflow);
          }
          const nextSlides = [...existing, ...accepted];
          setSlideIdx(Math.max(0, nextSlides.length - 1));
          return applyCargoImages(curr, nextSlides);
        });
      } finally {
        setUploadingImages(false);
      }
    },
    [item, onCleanupStoragePaths, onUploadExtraImages, uploadingImages]
  );

  // Allow pasting images directly into the bundle while editing an image item
  useEffect(() => {
    if (!draft || draft.kind !== "image") return;
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []).filter(isImageFile);
      if (files.length === 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      void addExtraFiles(files);
    };
    window.addEventListener("paste", onPaste, true);
    return () => window.removeEventListener("paste", onPaste, true);
  }, [addExtraFiles, draft]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (fullscreen && slideCount > 1) {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          setSlideIdx((idx) => (idx - 1 + slideCount) % slideCount);
          return;
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setSlideIdx((idx) => (idx + 1) % slideCount);
          return;
        }
      }

      if (!inInput && !draft && hasAreaNav) {
        // RTL: right = previous item, left = next item
        if (e.key === "ArrowRight") {
          e.preventDefault();
          goPrev();
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          goNext();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [discardPendingUploads, draft, fullscreen, goNext, goPrev, hasAreaNav, item, onClose, slideCount]);

  const quickTags = useMemo(() => {
    if (!item) return [];
    return rankSuggestedTags({
      items,
      people,
      selectedTags: item.tags,
      crateIds: item.crateIds,
      creatorNames: item.creatorNames,
      text: [item.title, item.notes, item.aiSummary].filter(Boolean).join(" "),
      vector: item.vectorPreview,
      selfId: item.id,
      limit: 6,
    });
  }, [item, items, people]);

  const quickCreators = useMemo(() => {
    if (!item || item.creatorNames.length > 0) return [];
    return rankSuggestedCreators({
      items,
      people,
      selectedNames: item.creatorNames,
      crateIds: item.crateIds,
      tags: item.tags,
      limit: 4,
    });
  }, [item, items, people]);

  const sheetRef = useModalDialog<HTMLElement>(Boolean(item), () => {
    if (draft) {
      discardPendingUploads();
      setDraft(null);
    } else {
      onClose();
    }
  });
  const lightboxRef = useModalDialog<HTMLDivElement>(Boolean(item) && fullscreen, () => setFullscreen(false));

  if (!item) return null;

  const view = draft ?? item;
  const slides = getCargoImages(view);
  const safeSlideIdx = slides.length > 0 ? Math.min(slideIdx, slides.length - 1) : 0;
  const activeSlide = slides[safeSlideIdx] ?? null;
  // The cover may also fall back to the item's own link or book preview
  const coverPreviews = safeSlideIdx === 0 ? previewCandidates(view) : [];
  const images = [...new Set([...(activeSlide ? cargoImageThumbUrls(activeSlide) : []), ...coverPreviews])];
  const image = images[0] ?? null;
  const fullImages = activeSlide
    ? [...new Set([...cargoImageFullUrls(activeSlide), ...coverPreviews])]
    : resolveItemFullImages(view);
  const fullImage = fullImages[0] ?? null;
  const isPdf = isPdfItem(view);
  const cachedVideo =
    activeSourceUrl && unfurlVideoCache.has(activeSourceUrl)
      ? unfurlVideoCache.get(activeSourceUrl) ?? null
      : probedVideo?.url === activeSourceUrl
      ? probedVideo.video
      : undefined;
  const video = cachedVideo !== undefined ? cachedVideo ?? syncVideo : syncVideo;
  const canFullscreen = Boolean(video || fullImage || isPdf);
  const patch = (p: Partial<CargoItem>) => setDraft((d) => (d ? { ...d, ...p } : d));
  const imageSuggestions = (view.suggestedTags ?? []).filter((t) => !view.tags.includes(t));

  const prevSlide = () => {
    if (slides.length > 1) setSlideIdx((safeSlideIdx - 1 + slides.length) % slides.length);
  };
  const nextSlide = () => {
    if (slides.length > 1) setSlideIdx((safeSlideIdx + 1) % slides.length);
  };

  const removeSlideAt = (idx: number) => {
    if (!draft) return;
    const currSlides = getCargoImages(draft);
    if (currSlides.length <= 1) return;
    const target = currSlides[idx];
    if (target?.storagePath && pendingUploadedPathsRef.current.includes(target.storagePath)) {
      pendingUploadedPathsRef.current = pendingUploadedPathsRef.current.filter((p) => p !== target.storagePath);
      onCleanupStoragePaths([target.storagePath]);
    }
    const nextSlides = currSlides.filter((_, i) => i !== idx);
    setDraft(applyCargoImages(draft, nextSlides));
    setSlideIdx((s) => Math.min(s, nextSlides.length - 1));
  };

  const promoteSlideToCover = (idx: number) => {
    if (!draft || idx <= 0) return;
    const currSlides = getCargoImages(draft);
    const chosen = currSlides[idx];
    if (!chosen) return;
    const nextSlides = [chosen, ...currSlides.filter((_, i) => i !== idx)];
    setDraft(applyCargoImages(draft, nextSlides));
    setSlideIdx(0);
  };

  const downloadActiveSlide = () => {
    if (!activeSlide) {
      onDownload(item);
      return;
    }
    onDownload({
      ...item,
      storagePath: activeSlide.storagePath,
      downloadUrl: activeSlide.downloadUrl,
      thumbUrl: activeSlide.thumbUrl,
      fileName: activeSlide.fileName ?? item.fileName,
      mimeType: activeSlide.mimeType ?? item.mimeType,
    });
  };

  const requestSuggestions = async () => {
    setSuggesting(true);
    setSuggestNote(null);
    const tags = await onSuggestTags(draft ?? item);
    setSuggesting(false);
    if (!tags || "error" in tags) {
      setSuggestNote(tags?.error ?? "לא הצלחנו להציע תגיות");
      return;
    }
    if (draft) patch({ suggestedTags: tags });
    if (tags.length === 0) setSuggestNote("אין הצעות חדשות");
  };

  const acceptImageTags = (accepted: string[]) => {
    const source = draft ?? item;
    const tags = [...source.tags, ...accepted.filter((t) => !source.tags.includes(t))];
    const suggestedTags = (source.suggestedTags ?? []).filter((t) => !accepted.includes(t));
    if (draft) patch({ tags, suggestedTags });
    else onUpdateItem({ ...item, tags, suggestedTags, updatedAt: Date.now() });
  };

  const save = () => {
    if (!draft || uploadingImages) return;
    const oldPaths = getCargoImages(item)
      .map((s) => s.storagePath)
      .filter((p): p is string => Boolean(p));
    const newPaths = new Set(
      getCargoImages(draft)
        .map((s) => s.storagePath)
        .filter((p): p is string => Boolean(p))
    );
    const removedCommitted = oldPaths.filter((p) => !newPaths.has(p));
    pendingUploadedPathsRef.current = [];
    if (removedCommitted.length > 0) {
      onCleanupStoragePaths(removedCommitted);
    }
    onUpdateItem({
      ...draft,
      title: draft.title.trim() || item.title,
      notes: draft.notes?.trim() ? draft.notes.trim() : null,
      updatedAt: Date.now(),
    });
    setDraft(null);
    setConfirmDelete(false);
  };

  const commitInlineNote = () => {
    const trimmed = noteDraft.trim();
    const nextNotes = trimmed ? trimmed : null;
    if ((item.notes ?? null) !== nextNotes) {
      onUpdateItem({ ...item, notes: nextNotes, updatedAt: Date.now() });
    }
    setNoteOpen(false);
  };

  const quickCatalogTags = quickTags.filter((s) => !imageSuggestions.includes(s.tag));

  const savedPeople = new Set(people.map((p) => p.name.toLowerCase()));
  const unsavedCreators = view.creatorNames.filter((c) => !savedPeople.has(c.toLowerCase()));
  const placements = view.crateIds
    .map((id) => getCratePath(crates, id))
    .filter((p) => p.length > 0);

  return (
    <>
      <div className="cargo-viewport z-[95] flex justify-end overflow-clip pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
        <motion.div
          data-modal-backdrop
          className="fixed inset-0 bg-black/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={onClose}
          aria-hidden="true"
        />
        <motion.aside
          ref={sheetRef}
          role="dialog"
          aria-modal="true"
          aria-label={item.title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex w-full max-w-[492px] flex-col overflow-hidden bg-[var(--harbor-hull)] shadow-[var(--shadow-sheet)] sm:border-e sm:border-white/10"
        >
          {/* Keep actions outside the scrolling preview and form. */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.06] px-3 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-2 sm:px-4 sm:pt-[calc(0.75rem+env(safe-area-inset-top))] sm:pb-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate rounded-full bg-white/8 px-2.5 py-1 text-xs font-semibold text-[var(--harbor-ink-secondary)] sm:px-3">
                {KIND_LABEL[item.kind]}
              </span>
              {hasAreaNav && !editing && (
                <div className="hidden shrink-0 items-center gap-0.5 rounded-full border border-white/10 bg-black/35 p-0.5 sm:flex">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="הפריט הקודם"
                    title="הפריט הקודם (→)"
                    className="flex size-11 items-center justify-center rounded-full text-[var(--harbor-ink)] hover:bg-white/12 cursor-pointer pointer-fine:size-8"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="tabular-nums px-1.5 text-xs font-semibold text-[var(--harbor-ink-secondary)]">
                    {areaIndex + 1} / {areaItems.length}
                  </span>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="הפריט הבא"
                    title="הפריט הבא (←)"
                    className="flex size-11 items-center justify-center rounded-full text-[var(--harbor-ink)] hover:bg-white/12 cursor-pointer pointer-fine:size-8"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              {editing ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      discardPendingUploads();
                      setDraft(null);
                      setConfirmDelete(false);
                    }}
                    className="min-h-11 rounded-full px-3.5 text-sm font-bold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer sm:pointer-fine:min-h-[38px]"
                  >
                    ביטול
                  </button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    disabled={uploadingImages}
                    onClick={save}
                    className="min-h-11 rounded-full bg-[var(--signal-buoy)] px-4 text-sm font-extrabold text-[#090A0C] disabled:opacity-55 cursor-pointer sm:pointer-fine:min-h-[38px]"
                  >
                    {uploadingImages ? "מעלה…" : "שמור"}
                  </motion.button>
                </>
              ) : (
                <>
                  {canFullscreen && (
                    <button
                      type="button"
                      onClick={() => setFullscreen(true)}
                      aria-label="הגדל למסך מלא"
                      title="הגדל למסך מלא"
                      className="flex size-11 items-center justify-center rounded-full bg-white/8 hover:bg-white/14 cursor-pointer sm:pointer-fine:size-10"
                    >
                      <Maximize2 className="h-4 w-4" />
                    </button>
                  )}
                  {(image || view.downloadUrl) && (
                    <button
                      type="button"
                      onClick={downloadActiveSlide}
                      aria-label="הורד מקור"
                      title="הורד מקור"
                      className="flex size-11 items-center justify-center rounded-full bg-white/8 hover:bg-white/14 cursor-pointer sm:pointer-fine:size-10"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  )}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setDraft({ ...item })}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/10 px-3 text-sm font-bold text-[var(--harbor-ink)] hover:bg-white/16 cursor-pointer sm:px-3.5 sm:pointer-fine:min-h-[38px]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    ערוך
                  </motion.button>
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="סגור"
                className="flex size-11 items-center justify-center rounded-full hover:bg-white/8 cursor-pointer sm:pointer-fine:size-10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-6 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pt-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))] sm:px-5">
            {video ? (
              <CargoVideoPlayer
                key={video.src}
                video={video}
                title={view.title}
                poster={image}
                onFullscreen={() => setFullscreen(true)}
              />
            ) : view.kind === "file" ? (
              <FilePreview item={view} onFullscreen={() => setFullscreen(true)} />
            ) : image ? (
              <div className="space-y-2.5">
                <div className="group relative overflow-hidden rounded-2xl bg-black/40">
                  <button
                    type="button"
                    onClick={() => setFullscreen(true)}
                    aria-label="הגדל תמונה למסך מלא"
                    className="block w-full cursor-zoom-in"
                  >
                    <CargoImg
                      srcs={images}
                      alt={view.title}
                      decoding="async"
                      className={`w-full object-contain sm:max-h-[52dvh] ${editing ? "max-h-[min(24dvh,12rem)]" : "max-h-[42dvh]"}`}
                      fallback={
                        <span className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-2 text-sm font-semibold text-[var(--harbor-ink-muted)]">
                          <ImageOff className="h-8 w-8" aria-hidden="true" />
                          התמונה לא זמינה
                        </span>
                      }
                    />
                  </button>

                  {slides.length > 1 && (
                    <>
                      <span className="pointer-events-none absolute top-2.5 start-2.5 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/75 px-2.5 py-1 text-xs font-semibold tabular-nums text-white backdrop-blur-sm">
                        <Layers className="h-3 w-3 text-[var(--signal-buoy)]" />
                        <span>
                          {safeSlideIdx + 1} / {slides.length}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={prevSlide}
                        aria-label="התמונה הקודמת"
                        className="absolute top-1/2 start-2.5 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/70 text-white transition hover:bg-black/90 cursor-pointer sm:pointer-fine:size-9"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={nextSlide}
                        aria-label="התמונה הבאה"
                        className="absolute top-1/2 end-2.5 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/70 text-white transition hover:bg-black/90 cursor-pointer sm:pointer-fine:size-9"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setFullscreen(true)}
                    aria-label="מסך מלא"
                    className="absolute bottom-2.5 end-2.5 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-white/15 bg-black/80 px-3 text-xs font-semibold text-white transition hover:bg-black/95 cursor-pointer sm:pointer-fine:min-h-9"
                  >
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>הגדל</span>
                  </button>
                </div>

                {slides.length > 1 && !editing && (
                  <div className="flex items-center gap-2 overflow-x-auto py-0.5">
                    {slides.map((s, idx) => {
                      const srcs = cargoImageThumbUrls(s);
                      const active = idx === safeSlideIdx;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSlideIdx(idx)}
                          aria-label={`תמונה ${idx + 1} מתוך ${slides.length}`}
                          aria-current={active ? "true" : undefined}
                          className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-white/8 transition cursor-pointer ${
                            active ? "ring-2 ring-[var(--signal-buoy)]" : "opacity-65 hover:opacity-100"
                          }`}
                        >
                          <CargoImg
                            srcs={srcs}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                            fallback={
                              <span className="flex h-full w-full items-center justify-center text-xs font-semibold text-[var(--harbor-ink-muted)]">
                                {idx + 1}
                              </span>
                            }
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : view.kind === "quote" ? (
              <blockquote className="rounded-2xl p-5 text-lg font-bold leading-relaxed" style={{ backgroundColor: view.dominantColors?.[0] ?? "#F96928", color: "#0B0C0E" }}>
                <bdi>{view.quoteText}</bdi>
              </blockquote>
            ) : null}

            <AnimatePresence mode="wait" initial={false}>
              {!draft ? (
                <motion.div
                  key={`view-${item.id}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.14 }}
                  className="space-y-5"
                >
                  <div>
                    <h2 className="text-xl font-extrabold leading-tight text-[var(--harbor-ink)]">
                      <bdi>{view.title}</bdi>
                    </h2>
                    {view.creatorNames.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {view.creatorNames.map((creator) => (
                          <button
                            key={creator}
                            type="button"
                            onClick={() => onFilterByCreator(creator)}
                            className="inline-flex min-h-[28px] items-center rounded-full border border-[var(--signal-cobalt)]/40 bg-[var(--signal-cobalt)]/15 px-2.5 text-xs font-semibold text-[var(--harbor-ink)] hover:bg-[var(--signal-cobalt)]/28 cursor-pointer"
                          >
                            <bdi>{creator}</bdi>
                          </button>
                        ))}
                      </div>
                    )}
                    {(view.originLocation?.label || view.foundLocation?.label) && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {view.originLocation?.label && (
                          <button
                            type="button"
                            onClick={() => onFilterByLocation(view.originLocation!.label)}
                            title={formatCoordsDMS(view.originLocation.lat, view.originLocation.lng) ?? undefined}
                            className="inline-flex min-h-[28px] items-center gap-1.5 rounded-full border border-[#14B8A6]/40 bg-[#14B8A6]/12 px-2.5 text-xs font-semibold text-[var(--harbor-ink)] hover:bg-[#14B8A6]/24 cursor-pointer"
                          >
                            <Compass className="h-3 w-3 shrink-0 text-[#14B8A6]" />
                            <span className="text-[var(--harbor-ink-secondary)] font-semibold">נוצר:</span>
                            <bdi>{view.originLocation.label}</bdi>
                          </button>
                        )}
                        {view.foundLocation?.label && (
                          <button
                            type="button"
                            onClick={() => onFilterByLocation(view.foundLocation!.label)}
                            title={formatCoordsDMS(view.foundLocation.lat, view.foundLocation.lng) ?? undefined}
                            className="inline-flex min-h-[28px] items-center gap-1.5 rounded-full border border-[var(--signal-orange)]/40 bg-[var(--signal-orange)]/12 px-2.5 text-xs font-semibold text-[var(--harbor-ink)] hover:bg-[var(--signal-orange)]/24 cursor-pointer"
                          >
                            <MapPin className="h-3 w-3 shrink-0 text-[var(--signal-orange)]" />
                            <span className="text-[var(--harbor-ink-secondary)] font-semibold">נמצא:</span>
                            <bdi>{view.foundLocation.label}</bdi>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Assigned tags + 1-tap quick cataloging suggestions */}
                  <div className="space-y-2">
                    {view.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {view.tags.map((t) => (
                          <TagPill key={t} tag={t} onClick={() => onFilterByTag(t)} />
                        ))}
                      </div>
                    )}

                    {quickCatalogTags.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="me-0.5 text-xs font-semibold text-[var(--harbor-ink-muted)]">
                          הוסף תגית:
                        </span>
                        {quickCatalogTags.map((s) => (
                          <TagPill
                            key={s.tag}
                            tag={s.tag}
                            active={false}
                            prefixPlus
                            onClick={() =>
                              onUpdateItem({
                                ...item,
                                tags: [...item.tags, s.tag],
                                updatedAt: Date.now(),
                              })
                            }
                          />
                        ))}
                      </div>
                    )}

                    {quickCreators.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="me-0.5 text-xs font-semibold text-[var(--harbor-ink-muted)]">
                          שייך יוצר:
                        </span>
                        {quickCreators.map((c) => (
                          <button
                            key={c.name}
                            type="button"
                            onClick={() =>
                              onUpdateItem({
                                ...item,
                                creatorNames: [...item.creatorNames, c.name],
                                creatorIds: c.personId ? [...item.creatorIds, c.personId] : item.creatorIds,
                                updatedAt: Date.now(),
                              })
                            }
                            className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--signal-cobalt)]/45 bg-[var(--signal-cobalt)]/10 px-2.5 text-xs font-semibold text-[var(--harbor-ink)] hover:bg-[var(--signal-cobalt)]/25 cursor-pointer"
                          >
                            <Plus className="h-3 w-3 shrink-0 text-[var(--signal-cobalt)]" />
                            <bdi>{c.name}</bdi>
                          </button>
                        ))}
                      </div>
                    )}

                    <ImageTagSuggestions
                      suggestions={imageSuggestions}
                      canSuggest
                      suggesting={suggesting}
                      note={suggestNote}
                      onSuggest={() => void requestSuggestions()}
                      onAccept={acceptImageTags}
                    />
                  </div>

                  {placements.length > 0 && (
                    <div className="space-y-1.5">
                      {placements.map((path) => {
                        const last = path[path.length - 1];
                        return (
                          <button
                            key={last.id}
                            type="button"
                            onClick={() => onNavigateToCrate(last.id)}
                            className="flex min-h-[40px] w-full items-center gap-1.5 rounded-xl bg-white/5 px-3 text-sm font-semibold text-[var(--harbor-ink)] hover:bg-white/10 cursor-pointer"
                          >
                            {path.map((c, d) => (
                              <MiniUnitIcon key={c.id} depth={d} color={c.color} className="h-4 w-5 shrink-0" />
                            ))}
                            <bdi className="min-w-0 break-words [overflow-wrap:anywhere] py-1 text-start leading-snug">{last.name}</bdi>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onFilterBayBySimilar(item)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/8 px-3.5 text-sm font-bold text-[var(--harbor-ink)] hover:bg-white/14 cursor-pointer"
                    >
                      <Radar className="h-4 w-4 text-[var(--signal-buoy)]" />
                      דומים
                    </button>
                    {view.sourceUrl && (
                      <a
                        href={view.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/8 px-3.5 text-sm font-bold text-[var(--harbor-ink)] hover:bg-white/14"
                      >
                        מקור
                        <ArrowUpRight className="h-4 w-4" />
                      </a>
                    )}
                    {unsavedCreators.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => onQuickAddPerson({ name })}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/8 px-3.5 text-sm font-bold text-[var(--signal-lavender)] hover:bg-white/14 cursor-pointer"
                      >
                        <UserPlus className="h-4 w-4" />
                        <bdi>{name}</bdi>
                      </button>
                    ))}
                  </div>

                  {/* Personal free-write description / notes */}
                  <div className="space-y-1.5">
                    {noteOpen ? (
                      <div className="space-y-2 rounded-2xl border border-white/12 bg-black/30 p-3">
                        <label htmlFor="insp-inline-notes" className="block text-xs font-semibold text-[var(--harbor-ink-muted)]">
                          תיאור אישי / הערות לעצמי
                        </label>
                        <textarea
                          id="insp-inline-notes"
                          autoFocus
                          dir="auto"
                          rows={3}
                          maxLength={5000}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                              e.preventDefault();
                              commitInlineNote();
                            } else if (e.key === "Escape") {
                              e.stopPropagation();
                              setNoteDraft(item.notes ?? "");
                              setNoteOpen(false);
                            }
                          }}
                          placeholder="כתוב לעצמך תיאור, הקשר או מחשבות על הפריט…"
                          className="w-full resize-y rounded-xl bg-black/35 p-2.5 text-sm leading-relaxed text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)] focus:outline-none"
                        />
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setNoteDraft(item.notes ?? "");
                              setNoteOpen(false);
                            }}
                            className="min-h-[32px] rounded-full px-3 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
                          >
                            ביטול
                          </button>
                          <button
                            type="button"
                            onClick={commitInlineNote}
                            className="min-h-[32px] rounded-full bg-[var(--signal-buoy)] px-3.5 text-xs font-bold text-[#090A0C] cursor-pointer"
                          >
                            שמור תיאור
                          </button>
                        </div>
                      </div>
                    ) : view.notes ? (
                      <button
                        type="button"
                        onClick={() => {
                          setNoteDraft(view.notes ?? "");
                          setNoteOpen(true);
                        }}
                        className="group flex w-full flex-col items-start gap-1 rounded-2xl border border-white/8 bg-white/[0.04] p-3 text-start transition hover:border-white/18 hover:bg-white/[0.07] cursor-pointer"
                      >
                        <span className="flex w-full items-center justify-between text-xs font-semibold text-[var(--harbor-ink-muted)]">
                          <span>תיאור אישי</span>
                          <Pencil className="h-3 w-3 opacity-60 group-hover:opacity-100" />
                        </span>
                        <p dir="auto" className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--harbor-ink)]">
                          <bdi>{view.notes}</bdi>
                        </p>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setNoteDraft("");
                          setNoteOpen(true);
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2 rounded-xl border border-dashed border-white/14 px-3 text-xs font-semibold text-[var(--harbor-ink-muted)] transition hover:border-[var(--signal-buoy)]/60 hover:text-[var(--harbor-ink)] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>הוסף תיאור אישי לעצמך…</span>
                      </button>
                    )}
                  </div>

                  {view.kind !== "quote" && view.quoteText && (
                    <p className="text-sm leading-relaxed text-[var(--harbor-ink-secondary)]">
                      <bdi>{view.quoteText}</bdi>
                    </p>
                  )}
                  {view.aiSummary && (
                    <p className="text-xs leading-relaxed text-[var(--harbor-ink-muted)]">
                      <bdi>{view.aiSummary}</bdi>
                    </p>
                  )}

                  {similarItems.length > 0 && (
                    <div>
                      <span className="mb-1.5 block text-xs font-semibold text-[var(--harbor-ink-muted)]">
                        קרובים בקטלוג
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {similarItems.slice(0, 4).map((sim) => {
                          const srcs = previewCandidates(sim);
                          return (
                            <button
                              key={sim.id}
                              type="button"
                              onClick={() => onSelectSimilar(sim)}
                              aria-label={sim.title}
                              className="aspect-square overflow-hidden rounded-xl bg-white/6 hover:ring-2 hover:ring-[var(--signal-buoy)] cursor-pointer"
                            >
                              <CargoImg
                                srcs={srcs}
                                loading="lazy"
                                decoding="async"
                                className="h-full w-full object-cover"
                                fallback={
                                  <span className="line-clamp-3 p-1.5 text-xs font-semibold text-[var(--harbor-ink-secondary)]">
                                    <bdi>{sim.title}</bdi>
                                  </span>
                                }
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="edit"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-5"
                >
                  {draft.kind === "image" && (
                    <div
                      data-inspector-image-drop
                      onDragOver={(e) => {
                        if (!Array.from(e.dataTransfer.types).includes("Files")) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "copy";
                        if (!dragOverImages) setDragOverImages(true);
                      }}
                      onDragLeave={() => setDragOverImages(false)}
                      onDrop={(e) => {
                        setDragOverImages(false);
                        const files = Array.from(e.dataTransfer.files ?? []);
                        if (files.length === 0) return;
                        e.preventDefault();
                        e.stopPropagation();
                        void addExtraFiles(files);
                      }}
                      className="space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--harbor-ink-secondary)]">
                          תמונות בפריט ({slides.length})
                        </span>
                        <span className="hidden text-xs font-semibold text-[var(--harbor-ink-muted)] sm:pointer-fine:inline">
                          הוספה · גרירה · ⌘V
                        </span>
                      </div>

                      <input
                        ref={extraImageInputRef}
                        type="file"
                        accept="image/*,.heic,.heif"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          const files = Array.from(e.target.files ?? []);
                          e.currentTarget.value = "";
                          if (files.length > 0) void addExtraFiles(files);
                        }}
                      />

                      <div
                        className={`grid grid-cols-4 gap-2 rounded-2xl border p-2 transition ${
                          dragOverImages
                            ? "border-[var(--signal-buoy)] bg-[var(--signal-buoy)]/10"
                            : "border-white/10 bg-black/25"
                        }`}
                      >
                        {slides.map((s, idx) => {
                          const srcs = cargoImageThumbUrls(s);
                          const active = idx === safeSlideIdx;
                          return (
                            <div
                              key={s.id}
                              className={`relative aspect-square overflow-hidden rounded-xl bg-white/8 ${
                                active ? "ring-2 ring-[var(--signal-buoy)]" : ""
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => setSlideIdx(idx)}
                                aria-label={`תמונה ${idx + 1}`}
                                className="block h-full w-full cursor-pointer"
                              >
                                <CargoImg
                                  srcs={srcs}
                                  loading="lazy"
                                  decoding="async"
                                  className="h-full w-full object-cover"
                                  fallback={
                                    <span className="flex h-full w-full items-center justify-center text-xs font-semibold text-[var(--harbor-ink-muted)]">
                                      {idx + 1}
                                    </span>
                                  }
                                />
                              </button>

                              {idx === 0 ? (
                              <span className="pointer-events-none absolute inset-x-1 bottom-1 rounded-md bg-black/75 py-0.5 text-center text-xs font-semibold text-[var(--signal-buoy)]">
                                  ראשית
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => promoteSlideToCover(idx)}
                                  className="absolute inset-x-1 bottom-1 rounded-md bg-black/80 py-1 text-center text-xs font-semibold text-white/90 transition hover:bg-[var(--signal-buoy)] hover:text-[#090A0C] cursor-pointer"
                                >
                                  קבע ראשית
                                </button>
                              )}

                              {slides.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeSlideAt(idx)}
                                  aria-label={`הסר תמונה ${idx + 1}`}
                                  title="הסר תמונה"
                                  className="absolute top-1 start-1 flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-black/80 text-white transition hover:bg-[var(--status-danger)] cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}

                        {slides.length < MAX_EXTRA_IMAGES + 1 && (
                          <button
                            type="button"
                            disabled={uploadingImages}
                            onClick={() => extraImageInputRef.current?.click()}
                            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-white/18 bg-white/[0.03] px-1 text-center text-xs font-semibold text-[var(--harbor-ink-secondary)] transition hover:border-[var(--signal-buoy)] hover:text-[var(--harbor-ink)] disabled:opacity-55 cursor-pointer"
                          >
                            <ImagePlus className="h-5 w-5 text-[var(--signal-buoy)]" />
                            <span>{uploadingImages ? "מעלה…" : "הוסף תמונות"}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  <Field label="כותרת" htmlFor="insp-title">
                    <input
                      id="insp-title"
                      value={draft.title}
                      onChange={(e) => patch({ title: e.target.value })}
                      className="min-h-[44px] w-full rounded-xl bg-black/30 px-3.5 text-sm font-semibold text-[var(--harbor-ink)]"
                    />
                  </Field>

                  {draft.kind === "quote" && (
                    <Field label="ציטוט" htmlFor="insp-quote">
                      <textarea
                        id="insp-quote"
                        rows={4}
                        value={draft.quoteText ?? ""}
                        onChange={(e) => patch({ quoteText: e.target.value })}
                        className="w-full rounded-xl bg-black/30 p-3 text-sm leading-relaxed text-[var(--harbor-ink)]"
                      />
                    </Field>
                  )}

                  <Field label="תיאור אישי" htmlFor="insp-notes">
                    <textarea
                      id="insp-notes"
                      dir="auto"
                      rows={3}
                      maxLength={5000}
                      value={draft.notes ?? ""}
                      onChange={(e) => patch({ notes: e.target.value })}
                      placeholder="הערות, הקשר או מחשבות לעצמך…"
                      className="w-full rounded-xl bg-black/30 p-3 text-sm leading-relaxed text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]"
                    />
                  </Field>

                  <CreatorTypeahead
                    label="יוצר"
                    savedPeople={people}
                    items={items}
                    crateIds={draft.crateIds}
                    tags={draft.tags}
                    selectedNames={draft.creatorNames}
                    onAddCreator={(sug) => {
                      if (draft.creatorNames.some((n) => n.toLowerCase() === sug.name.toLowerCase())) return;
                      patch({
                        creatorNames: [...draft.creatorNames, sug.name],
                        creatorIds: sug.personId ? [...draft.creatorIds, sug.personId] : draft.creatorIds,
                      });
                    }}
                    onRemoveCreator={(name) => patch({ creatorNames: draft.creatorNames.filter((n) => n !== name) })}
                  />

                  <div className="grid gap-3 sm:grid-cols-2">
                    <LocationField
                      label="איפה נוצר"
                      kind="origin"
                      value={draft.originLocation ?? null}
                      items={items}
                      onChange={(originLocation) => patch({ originLocation })}
                    />
                    <LocationField
                      label="איפה מצאתי"
                      kind="found"
                      value={draft.foundLocation ?? null}
                      items={items}
                      onChange={(foundLocation) => patch({ foundLocation })}
                    />
                  </div>

                  <Field label="קישור" htmlFor="insp-url">
                    <input
                      id="insp-url"
                      dir="ltr"
                      type="url"
                      value={draft.sourceUrl ?? ""}
                      onChange={(e) => patch({ sourceUrl: e.target.value.trim() || null })}
                      placeholder="https://"
                      className="min-h-[44px] w-full rounded-xl bg-black/30 px-3.5 text-sm text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]"
                    />
                  </Field>

                  <TagField
                    id="insp-tag"
                    label="תגיות"
                    tags={draft.tags}
                    onChange={(tags) => patch({ tags })}
                    items={items}
                    people={people}
                    crateIds={draft.crateIds}
                    creatorNames={draft.creatorNames}
                    text={[draft.title, draft.notes, draft.aiSummary].filter(Boolean).join(" ")}
                    vector={draft.vectorPreview}
                    selfId={draft.id}
                  />
                  <ImageTagSuggestions
                    suggestions={imageSuggestions}
                    canSuggest
                    suggesting={suggesting}
                    note={suggestNote}
                    onSuggest={() => void requestSuggestions()}
                    onAccept={acceptImageTags}
                  />

                  <div>
                    <span className="mb-1.5 block text-xs font-semibold text-[var(--harbor-ink-secondary)]">שיבוץ</span>
                    <div className="rounded-2xl bg-black/20 p-1.5">
                      <CrateTree
                        crates={crates}
                        selectedIds={draft.crateIds}
                        onToggle={(id) =>
                          patch({
                            crateIds: draft.crateIds.includes(id)
                              ? draft.crateIds.filter((x) => x !== id)
                              : [...draft.crateIds, id],
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="pt-2">
                    {!confirmDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-sm font-bold text-[var(--status-danger)] hover:bg-[var(--status-danger)]/12 cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                        מחק פריט
                      </button>
                    ) : (
                      <div className="flex items-center justify-between rounded-xl bg-[var(--status-danger)]/12 p-3">
                        <span className="text-sm font-semibold text-[var(--harbor-ink)]">למחוק לצמיתות?</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            className="min-h-[36px] rounded-lg px-3 text-sm font-semibold text-[var(--harbor-ink-secondary)] cursor-pointer"
                          >
                            השאר
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item)}
                            className="min-h-[36px] rounded-lg bg-[var(--status-danger-solid)] px-3 text-sm font-extrabold text-white cursor-pointer"
                          >
                            מחק
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Area filmstrip stays visible without scrolling the form. */}
          {hasAreaNav && !editing && (
            <div className="shrink-0 border-t border-white/10 px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center gap-2 overflow-x-auto py-0.5">
                {areaItems.map((entry, idx) => {
                  const thumbs = previewCandidates(entry);
                  const active = entry.id === item.id;
                  return (
                    <button
                      key={entry.id}
                      ref={active ? activeThumbRef : undefined}
                      type="button"
                      onClick={() => onSelectItem(entry.id)}
                      aria-label={`${idx + 1}: ${entry.title}`}
                      aria-current={active ? "true" : undefined}
                      className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-xl transition cursor-pointer ${
                        active
                          ? "ring-2 ring-[var(--signal-buoy)] scale-105"
                          : "opacity-65 hover:opacity-100"
                      } bg-white/8`}
                    >
                      <CargoImg
                        srcs={thumbs}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                        fallback={
                          <span className="flex h-full w-full items-center justify-center p-1 text-center text-xs font-semibold leading-tight text-[var(--harbor-ink)]">
                            <bdi className="line-clamp-2">{entry.title}</bdi>
                          </span>
                        }
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </motion.aside>
      </div>

      {/* Full-Screen Lightbox Overlay (with prominent exit button, backdrop click, Esc & Prev/Next) */}
      <AnimatePresence>
        {fullscreen && canFullscreen && (
          <motion.div
            ref={lightboxRef}
            role="dialog"
            aria-modal="true"
            aria-label={`תצוגת מסך מלא: ${view.title}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setFullscreen(false)}
            className="cargo-viewport z-[160] flex flex-col items-center justify-center bg-black/95 p-3 sm:p-6"
          >
            {/* Top Bar with Title, Counter, Download & Clear Exit Button */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 bg-gradient-to-b from-black/80 to-transparent pt-[calc(0.875rem+env(safe-area-inset-top))] pb-3.5 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] sm:pl-[max(1.5rem,env(safe-area-inset-left))] sm:pr-[max(1.5rem,env(safe-area-inset-right))]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFullscreen(false)}
                  aria-label="יציאה ממסך מלא"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/20 bg-white/14 px-4 text-sm font-extrabold text-white transition hover:bg-white/24 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                  <span>יציאה</span>
                </button>
                <span className="truncate text-sm font-bold text-white/90">
                  <bdi>{view.title}</bdi>
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {slides.length > 1 ? (
                  <span className="tabular-nums rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/85">
                    {safeSlideIdx + 1} / {slides.length}
                  </span>
                ) : (
                  hasAreaNav && (
                    <span className="tabular-nums rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/85">
                      {areaIndex + 1} / {areaItems.length}
                    </span>
                  )
                )}
                {(image || view.downloadUrl) && (
                  <button
                    type="button"
                    onClick={downloadActiveSlide}
                    aria-label="הורד מקור"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/12 text-white hover:bg-white/22 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Side Prev / Next Controls inside Full-Screen (slides when bundled, else area items) */}
            {(slides.length > 1 || hasAreaNav) && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (slides.length > 1) prevSlide();
                    else goPrev();
                  }}
                  aria-label={slides.length > 1 ? "התמונה הקודמת" : "הפריט הקודם"}
                  className="absolute start-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white transition hover:bg-white/20 sm:start-5 cursor-pointer"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (slides.length > 1) nextSlide();
                    else goNext();
                  }}
                  aria-label={slides.length > 1 ? "התמונה הבאה" : "הפריט הבא"}
                  className="absolute end-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white transition hover:bg-white/20 sm:end-5 cursor-pointer"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              </>
            )}

            {/* Screen-Size Video, Image, or PDF */}
            {video ? (
              <CargoVideoPlayer
                key={video.src}
                video={video}
                title={view.title}
                poster={image}
                fullscreen
              />
            ) : isPdf && view.downloadUrl ? (
              <iframe
                key={item.id}
                src={view.downloadUrl}
                title={view.title}
                onClick={(e) => e.stopPropagation()}
                className="mt-10 h-[84dvh] w-[92vw] rounded-xl bg-white shadow-2xl"
              />
            ) : fullImage ? (
              <motion.div
                key={`${item.id}-${safeSlideIdx}`}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.16 }}
                onClick={(e) => e.stopPropagation()}
              >
                <CargoImg
                  srcs={fullImages}
                  alt={view.title}
                  className={`${slides.length > 1 ? "max-h-[78dvh]" : "max-h-[88dvh]"} max-w-[94vw] rounded-lg object-contain shadow-2xl select-none`}
                  fallback={
                    <span className="flex flex-col items-center gap-2 text-sm font-semibold text-white/70">
                      <ImageOff className="h-10 w-10" aria-hidden="true" />
                      התמונה לא זמינה
                    </span>
                  }
                />
              </motion.div>
            ) : null}

            {slides.length > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex max-w-[92vw] items-center gap-2 overflow-x-auto rounded-2xl border border-white/15 bg-black/75 p-2 backdrop-blur-md"
              >
                {slides.map((s, idx) => {
                  const srcs = cargoImageThumbUrls(s);
                  const active = idx === safeSlideIdx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      aria-label={`תמונה ${idx + 1}`}
                      className={`h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-white/10 transition cursor-pointer ${
                        active ? "ring-2 ring-[var(--signal-buoy)]" : "opacity-60 hover:opacity-100"
                      }`}
                    >
                      <CargoImg srcs={srcs} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function ImageTagSuggestions({
  suggestions,
  canSuggest,
  suggesting,
  note,
  onSuggest,
  onAccept,
}: {
  suggestions: string[];
  canSuggest: boolean;
  suggesting: boolean;
  note: string | null;
  onSuggest: () => void;
  onAccept: (tags: string[]) => void;
}) {
  if (!canSuggest && suggestions.length === 0) return null;
  if (suggestions.length > 0) {
    return (
      <div className="space-y-2 rounded-2xl border border-[var(--signal-buoy)]/30 bg-[var(--signal-buoy)]/8 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--harbor-ink)]">
            <Sparkles className="h-3.5 w-3.5 text-[var(--signal-buoy)]" />
            הצעת AI
          </span>
          <button
            type="button"
            onClick={() => onAccept(suggestions)}
            className="min-h-[32px] rounded-full bg-white/10 px-3 text-xs font-semibold text-[var(--harbor-ink)] hover:bg-white/18 cursor-pointer"
          >
            הוסיפו הכל
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((t) => (
            <TagPill key={t} tag={t} active={false} prefixPlus onClick={() => onAccept([t])} />
          ))}
        </div>
        {canSuggest && (
          <button
            type="button"
            onClick={onSuggest}
            disabled={suggesting}
            className="text-xs font-semibold text-[var(--harbor-ink-muted)] underline-offset-2 hover:underline disabled:opacity-60 cursor-pointer"
          >
            {suggesting ? "מזהה תגיות…" : "הצעה חדשה"}
          </button>
        )}
        {note && <p className="text-xs font-semibold text-[var(--harbor-ink-muted)]">{note}</p>}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {canSuggest && (
        <button
          type="button"
          onClick={onSuggest}
          disabled={suggesting}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-white/8 px-3.5 text-sm font-bold text-[var(--harbor-ink)] hover:bg-white/14 disabled:opacity-60 cursor-pointer"
        >
          <Sparkles className="h-4 w-4 text-[var(--signal-buoy)]" />
          {suggesting ? "מזהה תגיות…" : "תגיות חכמות"}
        </button>
      )}
      {note && <p className="text-xs font-semibold text-[var(--harbor-ink-muted)]">{note}</p>}
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-[var(--harbor-ink-secondary)]">
        {label}
      </label>
      {children}
    </div>
  );
}
