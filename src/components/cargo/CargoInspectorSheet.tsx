"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Download, Pencil, Plus, Radar, Trash2, UserPlus, X } from "lucide-react";
import type { CargoItem, Crate, Person } from "@/lib/types";
import { fileBadge, getCratePath } from "@/lib/dock-utils";
import { CreatorTypeahead } from "@/components/cargo/CreatorTypeahead";
import { CrateTree } from "@/components/cargo/StowToCrateModal";
import { MiniUnitIcon } from "@/components/harbor/CargoUnits";
import { TagPill } from "@/components/harbor/TagPill";
import { MOTION } from "@/components/harbor/motion";

const KIND_LABEL: Record<CargoItem["kind"], string> = {
  image: "תמונה",
  quote: "ציטוט",
  book: "ספר",
  link: "קישור",
  file: "קובץ",
};

function FilePreview({ item }: { item: CargoItem }) {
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
  if (src && mime === "application/pdf") {
    return <iframe src={src} title={item.title} className="h-[62vh] w-full rounded-2xl bg-white" />;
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
  crates: Crate[];
  people: Person[];
  similarItems: CargoItem[];
  onClose: () => void;
  onUpdateItem: (updated: CargoItem) => void;
  onDeleteItem: (item: CargoItem) => void;
  onDownload: (item: CargoItem) => void;
  onSelectSimilar: (item: CargoItem) => void;
  onFilterBayBySimilar: (item: CargoItem) => void;
  onNavigateToCrate: (crateId: string) => void;
  onQuickAddPerson: (creator: { name: string }) => void;
}

export function CargoInspectorSheet({
  item,
  crates,
  people,
  similarItems,
  onClose,
  onUpdateItem,
  onDeleteItem,
  onDownload,
  onSelectSimilar,
  onFilterBayBySimilar,
  onNavigateToCrate,
  onQuickAddPerson,
}: CargoInspectorSheetProps) {
  const [draft, setDraft] = useState<CargoItem | null>(null);
  const [tagInput, setTagInput] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !item) return;
      if (draft) setDraft(null);
      else onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [draft, item, onClose]);

  if (!item) return null;

  const editing = draft !== null;
  const view = draft ?? item;
  const image =
    view.kind === "file" ? null : view.downloadUrl || view.thumbUrl || view.bookMeta?.coverUrl || view.linkMeta?.previewImage;
  const patch = (p: Partial<CargoItem>) => setDraft((d) => (d ? { ...d, ...p } : d));

  const save = () => {
    if (!draft) return;
    onUpdateItem({ ...draft, title: draft.title.trim() || item.title, updatedAt: Date.now() });
    setDraft(null);
    setConfirmDelete(false);
  };

  const addTag = () => {
    const clean = tagInput.trim().toLowerCase().replace(/^#+/, "");
    if (clean && draft && !draft.tags.includes(clean)) patch({ tags: [...draft.tags, clean] });
    setTagInput("");
  };

  const savedPeople = new Set(people.map((p) => p.name.toLowerCase()));
  const unsavedCreators = view.creatorNames.filter((c) => !savedPeople.has(c.toLowerCase()));
  const placements = view.crateIds
    .map((id) => getCratePath(crates, id))
    .filter((p) => p.length > 0);

  return (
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
        transition={MOTION.layout}
        className="relative z-10 flex h-dvh w-full max-w-[480px] flex-col overflow-y-auto border-e border-white/10 bg-[var(--harbor-hull)] shadow-[var(--shadow-sheet)]"
      >
        <div className="sticky top-0 z-20 flex items-center justify-between gap-2 bg-[var(--harbor-hull)]/95 px-4 py-3 backdrop-blur-md">
          <span className="rounded-full bg-white/8 px-3 py-1 text-xs font-bold text-[var(--harbor-ink-secondary)]">
            {KIND_LABEL[item.kind]}
          </span>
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

        <div className="space-y-6 px-5 pb-12">
          {view.kind === "file" ? (
            <FilePreview item={view} />
          ) : image ? (
            <div className="overflow-hidden rounded-2xl bg-black/40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt={view.title} className="max-h-[52vh] w-full object-contain" />
            </div>
          ) : view.kind === "quote" ? (
            <blockquote className="rounded-2xl p-5 text-lg font-bold leading-relaxed" style={{ backgroundColor: view.dominantColors?.[0] ?? "#F96928", color: "#0B0C0E" }}>
              <bdi>{view.quoteText}</bdi>
            </blockquote>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            {!draft ? (
              <motion.div
                key="view"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div>
                  <h2 className="text-xl font-extrabold leading-tight text-[var(--harbor-ink)]">
                    <bdi>{view.title}</bdi>
                  </h2>
                  {view.creatorNames.length > 0 && (
                    <p className="mt-1 text-sm font-semibold text-[var(--harbor-ink-secondary)]">
                      <bdi>{view.creatorNames.join(", ")}</bdi>
                    </p>
                  )}
                </div>

                {view.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {view.tags.map((t) => (
                      <TagPill key={t} tag={t} />
                    ))}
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
                  <div className="grid grid-cols-4 gap-2 pt-2">
                    {similarItems.slice(0, 4).map((sim) => {
                      const src = sim.thumbUrl || (sim.kind === "image" ? sim.downloadUrl : null) || sim.linkMeta?.previewImage;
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
                            <img src={src} alt="" className="h-full w-full object-cover" />
                          ) : (
                            <span className="line-clamp-3 p-1.5 text-[10px] font-semibold text-[var(--harbor-ink-secondary)]">
                              <bdi>{sim.title}</bdi>
                            </span>
                          )}
                        </button>
                      );
                    })}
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

                <CreatorTypeahead
                  label="יוצר"
                  savedPeople={people}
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

                <Field label="תגיות" htmlFor="insp-tag">
                  <div className="flex gap-2">
                    <input
                      id="insp-tag"
                      dir="auto"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                          e.preventDefault();
                          addTag();
                        }
                      }}
                      className="min-h-[44px] flex-1 rounded-xl bg-black/30 px-3.5 text-sm text-[var(--harbor-ink)]"
                    />
                    <button
                      type="button"
                      onClick={addTag}
                      aria-label="הוסף תגית"
                      className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/8 hover:bg-white/14 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  {draft.tags.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {draft.tags.map((t) => (
                        <TagPill key={t} tag={t} onRemove={() => patch({ tags: draft.tags.filter((x) => x !== t) })} />
                      ))}
                    </div>
                  )}
                </Field>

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
      </motion.aside>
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
