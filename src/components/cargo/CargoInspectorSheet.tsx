"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  Pencil,
  Plus,
  Radar,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import type { CargoItem, Crate, Person } from "@/lib/types";
import {
  fileBadge,
  getCratePath,
  rankSuggestedCreators,
  rankSuggestedTags,
} from "@/lib/dock-utils";
import { CreatorTypeahead } from "@/components/cargo/CreatorTypeahead";
import { CrateTree } from "@/components/cargo/StowToCrateModal";
import { MiniUnitIcon } from "@/components/harbor/CargoUnits";
import { TagField, TagPill } from "@/components/harbor/TagPill";
import { MOTION } from "@/components/harbor/motion";

const KIND_LABEL: Record<CargoItem["kind"], string> = {
  image: "תמונה",
  quote: "ציטוט",
  book: "ספר",
  link: "קישור",
  file: "קובץ",
};

function resolveItemThumb(item: CargoItem): string | null {
  if (item.kind === "file") return null;
  return (
    item.thumbUrl ||
    item.downloadUrl ||
    item.bookMeta?.coverUrl ||
    item.linkMeta?.previewImage ||
    null
  );
}

function resolveItemFullImage(item: CargoItem): string | null {
  if (item.kind === "file") return null;
  return (
    item.downloadUrl ||
    item.thumbUrl ||
    item.bookMeta?.coverUrl ||
    item.linkMeta?.previewImage ||
    null
  );
}

function isPdfItem(item: CargoItem): boolean {
  return Boolean(
    item.downloadUrl &&
      (item.mimeType === "application/pdf" || fileBadge(item).ext === "pdf")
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
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-white/15 bg-black/80 px-3 text-xs font-bold text-white transition hover:bg-black/95"
          >
            <span>פתח PDF</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
          {onFullscreen && (
            <button
              type="button"
              onClick={onFullscreen}
              aria-label="מסך מלא"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 bg-black/80 px-3 text-xs font-bold text-white transition hover:bg-black/95 cursor-pointer"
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
  onSuggestTags: (item: CargoItem) => Promise<string[] | null>;
  onUpdateItem: (updated: CargoItem) => void;
  onDeleteItem: (item: CargoItem) => void;
  onDownload: (item: CargoItem) => void;
  onSelectSimilar: (item: CargoItem) => void;
  onFilterBayBySimilar: (item: CargoItem) => void;
  onFilterByTag: (tag: string) => void;
  onFilterByCreator: (creatorName: string) => void;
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
  onDeleteItem,
  onDownload,
  onSelectSimilar,
  onFilterBayBySimilar,
  onFilterByTag,
  onFilterByCreator,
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
  const activeThumbRef = useRef<HTMLButtonElement | null>(null);

  const itemId = item?.id ?? null;

  // Reset edit/delete state cleanly when navigating to another item without remounting sheet
  useEffect(() => {
    setDraft(null);
    setConfirmDelete(false);
    setSuggestNote(null);
    setNoteOpen(false);
    setNoteDraft(item?.notes ?? "");
  }, [item?.notes, itemId]);

  // Close fullscreen automatically if navigated to an item that cannot render fullscreen
  useEffect(() => {
    if (fullscreen && item && !resolveItemFullImage(item) && !isPdfItem(item)) {
      setFullscreen(false);
    }
  }, [fullscreen, item]);

  useEffect(() => {
    activeThumbRef.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: "auto" });
  }, [itemId]);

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

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (e.key === "Escape") {
        e.stopPropagation();
        if (fullscreen) {
          setFullscreen(false);
        } else if (draft) {
          setDraft(null);
        } else {
          onClose();
        }
        return;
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
  }, [draft, fullscreen, goNext, goPrev, hasAreaNav, item, onClose]);

  const quickTags = useMemo(() => {
    if (!item) return [];
    return rankSuggestedTags({
      items,
      people,
      selectedTags: item.tags,
      crateIds: item.crateIds,
      creatorNames: item.creatorNames,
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

  if (!item) return null;

  const editing = draft !== null;
  const view = draft ?? item;
  const image = resolveItemThumb(view);
  const fullImage = resolveItemFullImage(view);
  const isPdf = isPdfItem(view);
  const canFullscreen = Boolean(fullImage || isPdf);
  const patch = (p: Partial<CargoItem>) => setDraft((d) => (d ? { ...d, ...p } : d));
  const imageSuggestions = (view.suggestedTags ?? []).filter((t) => !view.tags.includes(t));

  const requestSuggestions = async () => {
    setSuggesting(true);
    setSuggestNote(null);
    const tags = await onSuggestTags(draft ?? item);
    setSuggesting(false);
    if (!tags) {
      setSuggestNote("לא הצלחנו להציע תגיות");
      return;
    }
    if (draft) patch({ suggestedTags: tags });
    if (tags.length === 0) setSuggestNote("אין הצעות חדשות");
  };

  const acceptImageTag = (tag: string) => {
    const source = draft ?? item;
    const tags = source.tags.includes(tag) ? source.tags : [...source.tags, tag];
    const suggestedTags = (source.suggestedTags ?? []).filter((t) => t !== tag);
    if (draft) patch({ tags, suggestedTags });
    else onUpdateItem({ ...item, tags, suggestedTags, updatedAt: Date.now() });
  };

  const save = () => {
    if (!draft) return;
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
      <div className="fixed inset-0 z-[95] flex justify-end">
        <motion.div
          className="fixed inset-0 bg-black/60"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={onClose}
          aria-hidden="true"
        />
        <motion.aside
          role="dialog"
          aria-modal="true"
          aria-label={item.title}
          initial={{ x: "-100%" }}
          animate={{ x: 0 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 flex h-dvh w-full max-w-[492px] flex-col overflow-y-auto border-e border-white/10 bg-[var(--harbor-hull)] shadow-[var(--shadow-sheet)] will-change-transform"
        >
          {/* Sticky Header + Multi-Item Area Navigation */}
          <div className="sticky top-0 z-20 flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[var(--harbor-hull)] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-white/8 px-3 py-1 text-xs font-bold text-[var(--harbor-ink-secondary)]">
                {KIND_LABEL[item.kind]}
              </span>
              {hasAreaNav && !editing && (
                <div className="flex items-center gap-0.5 rounded-full border border-white/10 bg-black/35 p-0.5">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="הפריט הקודם"
                    title="הפריט הקודם (→)"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--harbor-ink)] hover:bg-white/12 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  <span className="tabular-nums px-1.5 text-xs font-bold text-[var(--harbor-ink-secondary)]">
                    {areaIndex + 1} / {areaItems.length}
                  </span>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="הפריט הבא"
                    title="הפריט הבא (←)"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--harbor-ink)] hover:bg-white/12 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {editing ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setDraft(null);
                      setConfirmDelete(false);
                    }}
                    className="min-h-[38px] rounded-full px-3.5 text-sm font-bold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
                  >
                    ביטול
                  </button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={save}
                    className="min-h-[38px] rounded-full bg-[var(--signal-buoy)] px-4 text-sm font-extrabold text-[#090A0C] cursor-pointer"
                  >
                    שמור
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
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-white/8 hover:bg-white/14 cursor-pointer"
                    >
                      <Maximize2 className="h-4 w-4" />
                    </button>
                  )}
                  {(image || view.downloadUrl) && (
                    <button
                      type="button"
                      onClick={() => onDownload(item)}
                      aria-label="הורד מקור"
                      title="הורד מקור"
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-white/8 hover:bg-white/14 cursor-pointer"
                    >
                      <Download className="h-4 w-4" />
                    </button>
                  )}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setDraft({ ...item })}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-sm font-bold text-[var(--harbor-ink)] hover:bg-white/16 cursor-pointer"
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
                className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/8 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-6 px-5 pt-4 pb-10">
            {view.kind === "file" ? (
              <FilePreview item={view} onFullscreen={() => setFullscreen(true)} />
            ) : image ? (
              <div className="group relative overflow-hidden rounded-2xl bg-black/40">
                <button
                  type="button"
                  onClick={() => setFullscreen(true)}
                  aria-label="הגדל תמונה למסך מלא"
                  className="block w-full cursor-zoom-in"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt={view.title} decoding="async" className="max-h-[52vh] w-full object-contain" />
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreen(true)}
                  aria-label="מסך מלא"
                  className="absolute bottom-2.5 end-2.5 inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/15 bg-black/80 px-3 text-xs font-bold text-white transition hover:bg-black/95 cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>הגדל</span>
                </button>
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
                            className="inline-flex min-h-[28px] items-center rounded-full border border-[var(--signal-cobalt)]/40 bg-[var(--signal-cobalt)]/15 px-2.5 text-xs font-bold text-[var(--harbor-ink)] hover:bg-[var(--signal-cobalt)]/28 cursor-pointer"
                          >
                            <bdi>{creator}</bdi>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Assigned tags + 1-tap quick cataloging suggestions */}
                  {(view.tags.length > 0 || quickCatalogTags.length > 0 || quickCreators.length > 0 || Boolean(image) || imageSuggestions.length > 0) && (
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
                          <span className="me-0.5 text-[11px] font-semibold text-[var(--harbor-ink-muted)]">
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
                          <span className="me-0.5 text-[11px] font-semibold text-[var(--harbor-ink-muted)]">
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
                              className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-[var(--signal-cobalt)]/45 bg-[var(--signal-cobalt)]/10 px-2.5 text-xs font-bold text-[var(--harbor-ink)] hover:bg-[var(--signal-cobalt)]/25 cursor-pointer"
                            >
                              <Plus className="h-3 w-3 shrink-0 text-[var(--signal-cobalt)]" />
                              <bdi>{c.name}</bdi>
                            </button>
                          ))}
                        </div>
                      )}

                      <ImageTagSuggestions
                        suggestions={imageSuggestions}
                        canSuggest={Boolean(image)}
                        suggesting={suggesting}
                        note={suggestNote}
                        onSuggest={() => void requestSuggestions()}
                        onAccept={acceptImageTag}
                      />
                    </div>
                  )}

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
                            <bdi className="truncate">{last.name}</bdi>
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
                        <label htmlFor="insp-inline-notes" className="block text-[11px] font-bold text-[var(--harbor-ink-muted)]">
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
                            className="min-h-[32px] rounded-full px-3 text-xs font-bold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
                          >
                            ביטול
                          </button>
                          <button
                            type="button"
                            onClick={commitInlineNote}
                            className="min-h-[32px] rounded-full bg-[var(--signal-buoy)] px-3.5 text-xs font-extrabold text-[#090A0C] cursor-pointer"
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
                        <span className="flex w-full items-center justify-between text-[11px] font-bold text-[var(--harbor-ink-muted)]">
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
                        className="flex min-h-[40px] w-full items-center gap-2 rounded-xl border border-dashed border-white/14 px-3 text-xs font-bold text-[var(--harbor-ink-muted)] transition hover:border-[var(--signal-buoy)]/60 hover:text-[var(--harbor-ink)] cursor-pointer"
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
                      <span className="mb-1.5 block text-[11px] font-bold text-[var(--harbor-ink-muted)]">
                        קרובים בקטלוג
                      </span>
                      <div className="grid grid-cols-4 gap-2">
                        {similarItems.slice(0, 4).map((sim) => {
                          const src = resolveItemThumb(sim);
                          return (
                            <button
                              key={sim.id}
                              type="button"
                              onClick={() => onSelectSimilar(sim)}
                              aria-label={sim.title}
                              className="aspect-square overflow-hidden rounded-xl bg-white/6 hover:ring-2 hover:ring-[var(--signal-buoy)] cursor-pointer"
                            >
                              {src ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={src} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                              ) : (
                                <span className="line-clamp-3 p-1.5 text-[10px] font-semibold text-[var(--harbor-ink-secondary)]">
                                  <bdi>{sim.title}</bdi>
                                </span>
                              )}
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
                  />
                  <ImageTagSuggestions
                    suggestions={imageSuggestions}
                    canSuggest={Boolean(image)}
                    suggesting={suggesting}
                    note={suggestNote}
                    onSuggest={() => void requestSuggestions()}
                    onAccept={acceptImageTag}
                  />

                  <div>
                    <span className="mb-1.5 block text-xs font-bold text-[var(--harbor-ink-secondary)]">שיבוץ</span>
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
                            className="min-h-[36px] rounded-lg bg-[var(--status-danger)] px-3 text-sm font-extrabold text-white cursor-pointer"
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

          {/* Sticky Area Filmstrip for instant jump navigation across items in the area */}
          {hasAreaNav && !editing && (
            <div className="sticky bottom-0 z-20 border-t border-white/10 bg-[var(--harbor-hull)] px-4 py-2.5">
              <div className="flex items-center gap-2 overflow-x-auto py-0.5">
                {areaItems.map((entry, idx) => {
                  const thumb = resolveItemThumb(entry);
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
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumb} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center p-1 text-center text-[9px] font-bold leading-tight text-[var(--harbor-ink)]">
                          <bdi className="line-clamp-2">{entry.title}</bdi>
                        </span>
                      )}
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
            role="dialog"
            aria-modal="true"
            aria-label={`תצוגת מסך מלא: ${view.title}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setFullscreen(false)}
            className="fixed inset-0 z-[160] flex flex-col items-center justify-center bg-black/95 p-3 sm:p-6"
          >
            {/* Top Bar with Title, Counter, Download & Clear Exit Button */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 bg-gradient-to-b from-black/80 to-transparent px-4 py-3.5 sm:px-6"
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
                {hasAreaNav && (
                  <span className="tabular-nums rounded-full bg-white/10 px-3 py-1.5 text-xs font-bold text-white/85">
                    {areaIndex + 1} / {areaItems.length}
                  </span>
                )}
                {(image || view.downloadUrl) && (
                  <button
                    type="button"
                    onClick={() => onDownload(item)}
                    aria-label="הורד מקור"
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/12 text-white hover:bg-white/22 cursor-pointer"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Side Prev / Next Controls inside Full-Screen */}
            {hasAreaNav && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goPrev();
                  }}
                  aria-label="הפריט הקודם"
                  className="absolute right-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white transition hover:bg-white/20 sm:right-5 cursor-pointer"
                >
                  <ChevronRight className="h-6 w-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    goNext();
                  }}
                  aria-label="הפריט הבא"
                  className="absolute left-3 top-1/2 z-20 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/65 text-white transition hover:bg-white/20 sm:left-5 cursor-pointer"
                >
                  <ChevronLeft className="h-6 w-6" />
                </button>
              </>
            )}

            {/* Screen-Size Image or PDF */}
            {isPdf && view.downloadUrl ? (
              <iframe
                key={item.id}
                src={view.downloadUrl}
                title={view.title}
                onClick={(e) => e.stopPropagation()}
                className="mt-10 h-[84dvh] w-[92vw] rounded-xl bg-white shadow-2xl"
              />
            ) : fullImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <motion.img
                key={item.id}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.16 }}
                onClick={(e) => e.stopPropagation()}
                src={fullImage}
                alt={view.title}
                className="max-h-[88dvh] max-w-[94vw] rounded-lg object-contain shadow-2xl select-none"
              />
            ) : null}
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
  onAccept: (tag: string) => void;
}) {
  if (!canSuggest && suggestions.length === 0) return null;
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
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((t) => (
            <TagPill key={t} tag={t} active={false} prefixPlus onClick={() => onAccept(t)} />
          ))}
        </div>
      )}
    </div>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-bold text-[var(--harbor-ink-secondary)]">
        {label}
      </label>
      {children}
    </div>
  );
}
