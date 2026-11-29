"use client";

import React, { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Container,
  Download,
  Plus,
  Radar,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { SIGNAL_SWATCHES, type CargoItem, type Crate, type Person } from "@/lib/types";
import { CreatorTypeahead } from "@/components/cargo/CreatorTypeahead";

const KIND_HEBREW: Record<CargoItem["kind"], string> = {
  image: "תמונה · IMAGE",
  quote: "ציטוט · QUOTE",
  book: "ספר · BOOK",
  link: "קישור · LINK",
};

interface CargoInspectorSheetProps {
  item: CargoItem | null;
  crates: Crate[];
  people: Person[];
  similarItems: CargoItem[];
  onClose: () => void;
  onUpdateItem: (updated: CargoItem) => void;
  onDeleteItem: (item: CargoItem) => void;
  onDownload: (item: CargoItem) => void;
  onOpenStowModal: (item: CargoItem) => void;
  onSelectSimilar: (item: CargoItem) => void;
  onFilterBayBySimilar: (item: CargoItem) => void;
  onQuickAddPerson: (creator: {
    name: string;
    role?: string;
    externalUrl?: string;
    wikidataId?: string;
  }) => void;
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
  onOpenStowModal,
  onSelectSimilar,
  onFilterBayBySimilar,
  onQuickAddPerson,
}: CargoInspectorSheetProps) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [sourceUrl, setSourceUrl] = useState(item?.sourceUrl ?? "");
  const [quoteText, setQuoteText] = useState(item?.quoteText ?? "");
  const [tagInput, setTagInput] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && item) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const hasImage = Boolean(
    item.downloadUrl || item.thumbUrl || item.linkMeta?.previewImage
  );

  const commitBasicFields = () => {
    const nextTitle = title.trim() || item.title;
    const nextUrl = sourceUrl.trim() || null;
    const nextQuote = item.kind === "quote" ? quoteText.trim() : item.quoteText;
    if (
      nextTitle !== item.title ||
      nextUrl !== item.sourceUrl ||
      nextQuote !== item.quoteText
    ) {
      onUpdateItem({
        ...item,
        title: nextTitle,
        sourceUrl: nextUrl,
        quoteText: nextQuote,
        updatedAt: Date.now(),
      });
    }
  };

  const addTag = () => {
    const clean = tagInput.trim().toLowerCase().replace(/^#+/, "");
    if (!clean) return;
    if (!item.tags.includes(clean)) {
      onUpdateItem({
        ...item,
        tags: [...item.tags, clean],
        updatedAt: Date.now(),
      });
    }
    setTagInput("");
  };

  const toggleCrate = (crateId: string) => {
    const active = item.crateIds.includes(crateId);
    onUpdateItem({
      ...item,
      crateIds: active
        ? item.crateIds.filter((id) => id !== crateId)
        : [...item.crateIds, crateId],
      updatedAt: Date.now(),
    });
  };

  const savedPeopleLower = new Set(people.map((p) => p.name.toLowerCase()));
  const unsavedCreators = item.creatorNames.filter(
    (c) => !savedPeopleLower.has(c.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[95] flex justify-end">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <motion.aside
        role="dialog"
        aria-modal="true"
        aria-label={`מפרט מטען: ${item.title}`}
        initial={{ x: -36, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex h-dvh w-full max-w-[510px] flex-col overflow-y-auto border-r border-[var(--harbor-line-strong)] bg-[var(--harbor-hull)] shadow-[var(--shadow-sheet)]"
      >
        {/* Top Bill of Lading Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[var(--harbor-line)] bg-[var(--harbor-hull)]/95 px-5 py-3.5 backdrop-blur-md corrugated-ribs">
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] px-2 py-0.5 font-mono text-[10px] font-extrabold text-[var(--harbor-ink)]">
              {KIND_HEBREW[item.kind]}
            </span>
            <span
              dir="ltr"
              className="tabular-nums font-mono text-xs text-[var(--harbor-ink-muted)]"
            >
              BOL-{item.id.slice(-6).toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {hasImage && (
              <button
                type="button"
                onClick={() => onDownload(item)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[var(--signal-buoy)] px-3 text-xs font-extrabold text-[#090A0C] hover:brightness-105 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>הורד מקור</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="סגור מפרט מטען"
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--harbor-ink-secondary)] hover:bg-[var(--harbor-berth)] hover:text-[var(--harbor-ink)] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-6 p-5 pb-12">
          {/* Preview Stage */}
          {hasImage && (
            <div className="overflow-hidden rounded-2xl border border-[var(--harbor-line)] bg-[#0A0C10]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  item.downloadUrl ||
                  item.thumbUrl ||
                  item.linkMeta?.previewImage ||
                  ""
                }
                alt={item.title}
                className="max-h-[340px] w-full object-contain"
              />
            </div>
          )}

          {/* Quick Actions Strip Including Prominent "הוסף למכולה" */}
          <div className="flex flex-wrap gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onOpenStowModal(item)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--signal-buoy)] px-3.5 text-xs font-extrabold text-[#090A0C] hover:brightness-105 cursor-pointer"
            >
              <Container className="h-4 w-4" />
              <span>הוסף למכולה · Stow</span>
            </motion.button>

            <button
              type="button"
              onClick={() => onFilterBayBySimilar(item)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] px-3.5 text-xs font-bold text-[var(--harbor-ink)] hover:bg-[var(--harbor-berth-hover)] cursor-pointer"
            >
              <Radar className="h-4 w-4 text-[var(--signal-buoy)]" />
              <span>עבודות קרובות · Similar</span>
            </button>

            {item.sourceUrl && (
              <a
                href={item.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-berth)] px-3.5 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
              >
                <span>מקור · Source</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* Editable Bill of Lading Metadata */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="inspector-title"
                className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
              >
                כותרת הפריט · Title
              </label>
              <input
                id="inspector-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={commitBasicFields}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-3.5 text-sm font-semibold text-[var(--harbor-ink)]"
              />
            </div>

            {item.kind === "quote" && (
              <div>
                <label
                  htmlFor="inspector-quote"
                  className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
                >
                  תוכן הציטוט · Quote Text
                </label>
                <textarea
                  id="inspector-quote"
                  rows={4}
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value)}
                  onBlur={commitBasicFields}
                  className="mt-1.5 w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] p-3 text-sm leading-relaxed text-[var(--harbor-ink)]"
                />
              </div>
            )}

            {/* Artist / Creator / Designer with Live Knowledge-Graph Suggestions */}
            <div>
              <CreatorTypeahead
                label="מעצב / אמן / יוצר · Creator"
                savedPeople={people}
                selectedNames={item.creatorNames}
                onAddCreator={(sug) => {
                  if (
                    item.creatorNames.some(
                      (n) => n.toLowerCase() === sug.name.toLowerCase()
                    )
                  ) {
                    return;
                  }
                  onUpdateItem({
                    ...item,
                    creatorNames: [...item.creatorNames, sug.name],
                    creatorIds: sug.personId
                      ? [...item.creatorIds, sug.personId]
                      : item.creatorIds,
                    updatedAt: Date.now(),
                  });
                }}
                onRemoveCreator={(name) => {
                  onUpdateItem({
                    ...item,
                    creatorNames: item.creatorNames.filter((n) => n !== name),
                    updatedAt: Date.now(),
                  });
                }}
              />

              {unsavedCreators.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {unsavedCreators.map((creatorName) => (
                    <button
                      key={creatorName}
                      type="button"
                      onClick={() => onQuickAddPerson({ name: creatorName })}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--harbor-line)] bg-[var(--harbor-berth)] px-2.5 py-1 text-[11px] font-semibold text-[var(--signal-lavender)] hover:border-[var(--signal-lavender)] cursor-pointer"
                    >
                      <UserPlus className="h-3 w-3" />
                      <span>שמור את {creatorName} לצוות</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Source Link */}
            <div>
              <label
                htmlFor="inspector-link"
                className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
              >
                קישור מקור · Reference URL
              </label>
              <input
                id="inspector-link"
                dir="ltr"
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                onBlur={commitBasicFields}
                placeholder="https://..."
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]"
              />
            </div>

            {/* Crates & Sub-crates Assignment */}
            <div>
              <span className="block text-xs font-bold text-[var(--harbor-ink-secondary)]">
                מאוחסן במכולות · Crates
              </span>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {crates.map((crate) => {
                  const active = item.crateIds.includes(crate.id);
                  const sw = SIGNAL_SWATCHES[crate.color];
                  return (
                    <button
                      key={crate.id}
                      type="button"
                      onClick={() => toggleCrate(crate.id)}
                      style={
                        active
                          ? { backgroundColor: sw.bg, color: sw.ink }
                          : undefined
                      }
                      className={`min-h-[34px] rounded-xl px-3 text-xs font-bold transition cursor-pointer ${
                        active
                          ? "shadow-xs"
                          : "border border-[var(--harbor-line)] bg-[var(--harbor-bg)] text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
                      }`}
                    >
                      {crate.parentId ? `↳ ${crate.name}` : crate.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Personal Tags */}
            <div>
              <label
                htmlFor="inspector-tag-input"
                className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
              >
                תגיות אישיות · Personal Tags
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="inspector-tag-input"
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  placeholder="הוסף תגית אישית..."
                  className="min-h-[44px] flex-1 rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]"
                />
                <button
                  type="button"
                  onClick={addTag}
                  aria-label="הוסף תגית"
                  className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] text-[var(--harbor-ink)] hover:bg-[var(--harbor-berth-hover)] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {item.tags.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {item.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        onUpdateItem({
                          ...item,
                          tags: item.tags.filter((t) => t !== tag),
                          updatedAt: Date.now(),
                        })
                      }
                      className="rounded-full border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] px-2.5 py-1 text-xs font-medium text-[var(--harbor-ink)] hover:border-[var(--status-danger)] cursor-pointer"
                    >
                      #{tag} ×
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* AI Visual Descriptor */}
            {item.aiSummary && (
              <div className="rounded-2xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--signal-buoy)]">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>אינדקס קרבה חזותי וסמנטי · AI Vector Summary</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--harbor-ink-secondary)]">
                  {item.aiSummary}
                </p>
              </div>
            )}
          </div>

          {/* Nearby Cargo (Proximity Search Results) */}
          {similarItems.length > 0 && (
            <div className="border-t border-[var(--harbor-line)] pt-5">
              <h3 className="text-sm font-extrabold text-[var(--harbor-ink)]">
                עבודות דומות ברציף שלך · Similar Cargo
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {similarItems.slice(0, 4).map((sim) => (
                  <button
                    key={sim.id}
                    type="button"
                    onClick={() => onSelectSimilar(sim)}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-berth)] text-start hover:border-[var(--signal-buoy)] cursor-pointer"
                  >
                    {sim.thumbUrl || sim.downloadUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={sim.thumbUrl || sim.downloadUrl || ""}
                        alt={sim.title}
                        className="h-24 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-24 items-center p-2.5 text-xs font-semibold text-[var(--harbor-ink-secondary)] bg-[#131720]">
                        <span className="line-clamp-3">
                          {sim.quoteText || sim.title}
                        </span>
                      </div>
                    )}
                    <div className="p-2">
                      <p className="truncate text-xs font-bold text-[var(--harbor-ink)]">
                        {sim.title}
                      </p>
                      {sim.creatorNames[0] && (
                        <p className="truncate text-[11px] text-[var(--harbor-ink-muted)]">
                          {sim.creatorNames[0]}
                        </p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Destructive Zone with Confirmation */}
          <div className="border-t border-[var(--harbor-line)] pt-4">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-xs font-bold text-[var(--status-danger)] hover:bg-[var(--status-danger)]/15 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>הסר מטען מהנמל · Remove Cargo</span>
              </button>
            ) : (
              <div className="flex items-center justify-between rounded-xl border border-[var(--status-danger)]/40 bg-[var(--status-danger)]/10 p-3">
                <span className="text-xs font-semibold text-[var(--harbor-ink)]">
                  להסיר את הפריט לצמיתות?
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold text-[var(--harbor-ink-secondary)] cursor-pointer"
                  >
                    השאר
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item)}
                    className="min-h-[36px] rounded-lg bg-[var(--status-danger)] px-3 text-xs font-extrabold text-white cursor-pointer"
                  >
                    מחק
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </motion.aside>
    </div>
  );
}
