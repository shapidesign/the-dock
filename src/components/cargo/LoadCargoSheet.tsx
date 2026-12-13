"use client";

import React, { useCallback, useRef, useState } from "react";
import { motion } from "motion/react";
import { BookOpen, ChevronDown, FilePlus2, Link2, Quote, Upload, X } from "lucide-react";
import { useModalDialog } from "@/hooks/useModalDialog";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import type { CargoItem, CargoKind, CargoLocation, Crate, Person } from "@/lib/types";
import { CreatorTypeahead } from "@/components/cargo/CreatorTypeahead";
import { LocationField } from "@/components/cargo/LocationField";
import { getCratePath, truncateSmart } from "@/lib/dock-utils";
import { MiniUnitIcon } from "@/components/harbor/CargoUnits";
import { TagField } from "@/components/harbor/TagPill";
import { MOTION } from "@/components/harbor/motion";

interface LoadCargoSheetProps {
  open: boolean;
  targetCrateId: string | null;
  crates: Crate[];
  items: CargoItem[];
  people: Person[];
  onClose: () => void;
  onUploadFiles: (
    files: File[],
    meta: {
      creatorNames: string[];
      tags: string[];
      crateIds: string[];
      sourceUrl: string | null;
      originLocation: CargoLocation | null;
      foundLocation: CargoLocation | null;
    }
  ) => Promise<CargoItem | null>;
  onUploaded: (item: CargoItem, fileCount: number) => void;
  onAddStructuredCargo: (payload: {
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
  }) => Promise<CargoItem | null>;
}

const TABS = [
  { id: "image", label: "קובץ", icon: FilePlus2 },
  { id: "link", label: "קישור", icon: Link2 },
  { id: "quote", label: "ציטוט", icon: Quote },
  { id: "book", label: "ספר", icon: BookOpen },
] as const;

const inputCls =
  "min-h-[44px] w-full rounded-xl bg-black/30 px-3.5 text-sm text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]";

export function LoadCargoSheet({
  open,
  targetCrateId,
  crates,
  items,
  people,
  onClose,
  onUploadFiles,
  onUploaded,
  onAddStructuredCargo,
}: LoadCargoSheetProps) {
  const [tab, setTab] = useState<CargoKind>("image");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [quoteText, setQuoteText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [bookYear, setBookYear] = useState("");
  const [bookCoverUrl, setBookCoverUrl] = useState("");
  const [creatorNames, setCreatorNames] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [originLocation, setOriginLocation] = useState<CargoLocation | null>(null);
  const [foundLocation, setFoundLocation] = useState<CargoLocation | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const uploading = tab === "image" && submitting;
  const coarse = useCoarsePointer();
  const close = useCallback(() => {
    setTitle("");
    setQuoteText("");
    setSourceUrl("");
    setBookYear("");
    setBookCoverUrl("");
    setCreatorNames([]);
    setTags([]);
    setOriginLocation(null);
    setFoundLocation(null);
    setSubmitting(false);
    setDetailsOpen(false);
    onClose();
  }, [onClose]);
  const dialogRef = useModalDialog<HTMLDivElement>(open, close);

  if (!open) return null;

  const path = targetCrateId ? getCratePath(crates, targetCrateId) : [];
  const crateIds = targetCrateId ? [targetCrateId] : [];

  const showDetails = tab !== "image" || detailsOpen;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === "image" || submitting) return;
    const resolvedTitle =
      title.trim() || (tab === "quote" ? truncateSmart(quoteText.trim(), 58) : sourceUrl.trim());
    if (!resolvedTitle) return;
    setSubmitting(true);
    await onAddStructuredCargo({
      kind: tab,
      title: resolvedTitle,
      creatorNames,
      sourceUrl: sourceUrl.trim() || null,
      tags,
      crateIds,
      originLocation,
      foundLocation,
      quoteText: tab === "quote" ? quoteText.trim() : undefined,
      bookYear: tab === "book" ? bookYear.trim() : undefined,
      bookCoverUrl: tab === "book" ? bookCoverUrl.trim() : undefined,
    });
    close();
  };

  return (
    <div className="cargo-viewport z-[100] flex items-end justify-center pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] sm:items-center sm:py-4" role="dialog" aria-modal="true" aria-labelledby="load-sheet-title" ref={dialogRef}>
      <div className="fixed inset-0 bg-black/70" onClick={close} aria-hidden="true" />
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={MOTION.settle}
        className="relative z-10 max-h-full w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-3xl border border-white/12 bg-[var(--harbor-hull)] px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[var(--shadow-sheet)] sm:rounded-3xl sm:p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 id="load-sheet-title" className="flex min-w-0 items-center gap-2 text-lg font-extrabold text-[var(--harbor-ink)]">
            <span className="shrink-0">פריקה אל</span>
            <span className="flex min-w-0 items-center gap-1 rounded-full bg-white/8 px-2.5 py-1 text-sm">
              <MiniUnitIcon depth={path.length ? path.length - 1 : null} color={path.at(-1)?.color} className="h-4 w-5 shrink-0" />
              <bdi className="break-words [overflow-wrap:anywhere] leading-snug">{path.at(-1)?.name ?? "הרציף"}</bdi>
            </span>
          </h2>
          <button type="button" onClick={close} aria-label="סגור" className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-white/8 cursor-pointer sm:pointer-fine:size-10">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div role="tablist" aria-label="סוג" className="mt-4 grid grid-cols-4 gap-1 rounded-2xl bg-black/30 p-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              disabled={submitting}
              onClick={() => setTab(id)}
              className={`relative flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                tab === id ? "text-[#090A0C]" : "text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
              }`}
            >
              {tab === id && (
                <motion.span layoutId="load-tab" transition={MOTION.press} className="absolute inset-0 rounded-xl bg-[var(--signal-buoy)]" />
              )}
              <Icon className="relative h-4 w-4" />
              <span className="relative">{label}</span>
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          {tab === "image" && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={async (e) => {
                  const input = e.currentTarget;
                  const files = Array.from(input.files ?? []);
                  input.value = "";
                  if (files.length === 0 || uploading) return;
                  setSubmitting(true);
                  try {
                    const item = await onUploadFiles(files, {
                      creatorNames,
                      tags,
                      crateIds,
                      sourceUrl: sourceUrl.trim() || null,
                      originLocation,
                      foundLocation,
                    });
                    // A dismissed upload can finish in the background without opening a new sheet.
                    if (item && input.isConnected) {
                      close();
                      onUploaded(item, files.length);
                    }
                  } finally {
                    if (input.isConnected) setSubmitting(false);
                  }
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="corrugated-ribs flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/15 px-4 py-6 text-center transition hover:border-[var(--signal-buoy)] disabled:opacity-65 cursor-pointer sm:px-6 sm:py-9"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--signal-buoy)] text-[#090A0C]">
                  <Upload className="h-6 w-6" />
                </span>
                <span className="text-sm font-extrabold text-[var(--harbor-ink)]" role="status">{uploading ? "מעלה…" : "בחירת קבצים"}</span>
                <span className="text-xs text-[var(--harbor-ink-muted)]">
                  תמונה, וידאו, PDF, מסמך, MD{coarse ? null : <span> · אפשר גם לגרור או להדביק (⌘V)</span>}
                </span>
              </button>
            </>
          )}

          {tab === "book" && (
            <CreatorTypeahead
              label="חיפוש ספר"
              placeholder="שם הספר"
              mode="book"
              savedPeople={people}
              selectedNames={[]}
              onSelectBook={(book) => {
                setTitle(book.name);
                if (book.role) setCreatorNames([book.role]);
                if (book.year) setBookYear(book.year);
                if (book.avatarUrl) setBookCoverUrl(book.avatarUrl);
                if (book.externalUrl) setSourceUrl(book.externalUrl);
              }}
            />
          )}

          {tab === "link" && (
            <input
              aria-label="קישור"
              dir="ltr"
              type="url"
              required
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://"
              className={inputCls}
            />
          )}

          {tab === "quote" && (
            <textarea
              aria-label="ציטוט"
              required
              rows={3}
              dir="auto"
              value={quoteText}
              onChange={(e) => setQuoteText(e.target.value)}
              placeholder="ציטוט"
              className={`${inputCls} py-3`}
            />
          )}

          {tab !== "image" && (
            <input
              aria-label="כותרת"
              dir="auto"
              required={tab === "book"}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="כותרת"
              className={inputCls}
            />
          )}

          {tab === "image" && (
            <button
              type="button"
              onClick={() => setDetailsOpen((v) => !v)}
              aria-expanded={detailsOpen}
              aria-controls="load-sheet-details"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-[var(--harbor-ink-secondary)] hover:bg-white/8 hover:text-[var(--harbor-ink)] cursor-pointer"
            >
              <ChevronDown className={`h-4 w-4 transition ${detailsOpen ? "rotate-180" : ""}`} />
              פרטים נוספים (לא חובה)
            </button>
          )}

          {showDetails && (
          <div id="load-sheet-details" className="space-y-4">
          <CreatorTypeahead
            label="יוצר"
            savedPeople={people}
            items={items}
            crateIds={crateIds}
            tags={tags}
            selectedNames={creatorNames}
            onAddCreator={(c) =>
              !creatorNames.some((n) => n.toLowerCase() === c.name.toLowerCase()) &&
              setCreatorNames([...creatorNames, c.name])
            }
            onRemoveCreator={(name) => setCreatorNames(creatorNames.filter((n) => n !== name))}
          />

          <TagField
            label="תגיות"
            tags={tags}
            onChange={setTags}
            items={items}
            people={people}
            crateIds={crateIds}
            creatorNames={creatorNames}
            text={`${title} ${quoteText}`}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <LocationField
              label="איפה נוצר"
              kind="origin"
              value={originLocation}
              items={items}
              onChange={setOriginLocation}
            />
            <LocationField
              label="איפה מצאתי"
              kind="found"
              value={foundLocation}
              items={items}
              onChange={setFoundLocation}
            />
          </div>
          </div>
          )}

          {tab !== "image" && (
            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={submitting}
              className="min-h-[48px] w-full rounded-xl bg-[var(--signal-buoy)] text-sm font-extrabold text-[#090A0C] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? "פורק…" : "פרוק"}
            </motion.button>
          )}
        </form>
      </motion.div>
    </div>
  );
}
