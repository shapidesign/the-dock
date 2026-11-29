"use client";

import React, { useRef, useState } from "react";
import { motion } from "motion/react";
import {
  BookOpen,
  CheckCircle2,
  Container,
  ImagePlus,
  Link2,
  Plus,
  Quote,
  Upload,
  UserPlus,
  X,
} from "lucide-react";
import {
  SIGNAL_SWATCHES,
  type CargoItem,
  type CargoKind,
  type Crate,
  type Person,
} from "@/lib/types";
import { CreatorTypeahead } from "@/components/cargo/CreatorTypeahead";
import { truncateSmart } from "@/lib/dock-utils";

interface LoadCargoSheetProps {
  open: boolean;
  defaultCrateId: string | null;
  crates: Crate[];
  people: Person[];
  onClose: () => void;
  onUploadFiles: (
    files: File[],
    meta: {
      creatorNames: string[];
      tags: string[];
      crateIds: string[];
      sourceUrl: string | null;
    }
  ) => Promise<CargoItem | null>;
  onAddStructuredCargo: (payload: {
    kind: Exclude<CargoKind, "image">;
    title: string;
    creatorNames: string[];
    sourceUrl: string | null;
    tags: string[];
    crateIds: string[];
    quoteText?: string;
    bookYear?: string;
    bookCoverUrl?: string;
  }) => Promise<CargoItem | null>;
  onOpenStowModal: (item: CargoItem) => void;
  onOpenCrewComposer: () => void;
}

export function LoadCargoSheet({
  open,
  defaultCrateId,
  crates,
  people,
  onClose,
  onUploadFiles,
  onAddStructuredCargo,
  onOpenStowModal,
  onOpenCrewComposer,
}: LoadCargoSheetProps) {
  const [tab, setTab] = useState<CargoKind>("image");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [quoteText, setQuoteText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [bookYear, setBookYear] = useState("");
  const [bookCoverUrl, setBookCoverUrl] = useState("");
  const [creatorNames, setCreatorNames] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [crateIds, setCrateIds] = useState<string[]>(
    defaultCrateId && defaultCrateId !== "__unsorted__" ? [defaultCrateId] : []
  );
  const [submitting, setSubmitting] = useState(false);
  const [landedItem, setLandedItem] = useState<CargoItem | null>(null);

  if (!open) return null;

  const addTag = () => {
    const clean = tagInput.trim().toLowerCase().replace(/^#+/, "");
    if (clean && !tags.includes(clean)) setTags([...tags, clean]);
    setTagInput("");
  };

  const resetFormFields = () => {
    setTitle("");
    setQuoteText("");
    setSourceUrl("");
    setBookYear("");
    setBookCoverUrl("");
    setCreatorNames([]);
    setTags([]);
    setTagInput("");
    setSubmitting(false);
  };

  const resetAndClose = () => {
    resetFormFields();
    setLandedItem(null);
    onClose();
  };

  const handleStructuredSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === "image" || submitting) return;

    const resolvedTitle =
      title.trim() ||
      (tab === "quote"
        ? truncateSmart(quoteText.trim(), 58) || "ציטוט חדש"
        : sourceUrl.trim());
    if (!resolvedTitle) return;

    setSubmitting(true);
    const created = await onAddStructuredCargo({
      kind: tab,
      title: resolvedTitle,
      creatorNames,
      sourceUrl: sourceUrl.trim() || null,
      tags,
      crateIds,
      quoteText: tab === "quote" ? quoteText.trim() : undefined,
      bookYear: tab === "book" ? bookYear.trim() : undefined,
      bookCoverUrl: tab === "book" ? bookCoverUrl.trim() : undefined,
    });
    resetFormFields();
    if (created) {
      setLandedItem(created);
    } else {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="פריקת מטען לנמל · Load Cargo"
    >
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={resetAndClose}
      />

      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-hull)] p-5 sm:p-6 shadow-[var(--shadow-sheet)]"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[var(--harbor-ink)]">
              {landedItem
                ? "המטען נפרק ברציף! · Cargo Landed"
                : "פריקת מטען לנמל · Load Cargo"}
            </h2>
            <p className="text-xs text-[var(--harbor-ink-muted)]">
              {landedItem
                ? "הפריט נשמר ברציף — שייך אותו כעת למכולה או המשך לפריקה נוספת."
                : "תמונות ברזולוציה מלאה, קישורים, ציטוטים, ספרים ויוצרים."}
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="סגור חלון פריקת מטען"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[var(--harbor-ink-secondary)] hover:bg-[var(--harbor-berth)] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Post-Entry Confirmation Stage with Prominent "הוסף למכולה" CTA */}
        {landedItem ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-5 space-y-5 rounded-2xl border border-[var(--signal-buoy)]/45 bg-[var(--harbor-bg)] p-5 corrugated-ribs"
          >
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--signal-green)]/20 text-[var(--signal-green)]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-base font-extrabold text-[var(--harbor-ink)]">
                  <bdi>{landedItem.title}</bdi>
                </h3>
                {landedItem.creatorNames.length > 0 && (
                  <p className="mt-0.5 text-xs text-[var(--harbor-ink-secondary)]">
                    <bdi>{landedItem.creatorNames.join(" , ")}</bdi>
                  </p>
                )}
              </div>
            </div>

            {/* Primary Requested Action: "הוסף למכולה" */}
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                const target = landedItem;
                resetAndClose();
                onOpenStowModal(target);
              }}
              className="flex min-h-[50px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[var(--signal-buoy)] px-5 text-sm font-extrabold text-[#090A0C] shadow-sm hover:brightness-105 cursor-pointer"
            >
              <Container className="h-5 w-5" />
              <span>הוסף למכולה · Add to Crate</span>
            </motion.button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setLandedItem(null)}
                className="min-h-[42px] rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] px-4 text-xs font-bold text-[var(--harbor-ink)] hover:bg-[var(--harbor-berth-hover)] cursor-pointer"
              >
                + הוסף פריט נוסף
              </button>
              <button
                type="button"
                onClick={resetAndClose}
                className="min-h-[42px] rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-hull)] px-4 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                סגור לרציף המטען
              </button>
            </div>
          </motion.div>
        ) : (
          <>
            {/* Cargo Medium Tabs */}
            <div
              role="tablist"
              aria-label="סוג מטען"
              className="mt-4 grid grid-cols-5 gap-1.5 rounded-2xl bg-[var(--harbor-bg)] p-1.5 border border-[var(--harbor-line)]"
            >
              {(
                [
                  { id: "image", label: "תמונה", sub: "Image", icon: ImagePlus },
                  { id: "link", label: "קישור", sub: "Link", icon: Link2 },
                  { id: "quote", label: "ציטוט", sub: "Quote", icon: Quote },
                  { id: "book", label: "ספר", sub: "Book", icon: BookOpen },
                ] as const
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`flex min-h-[44px] flex-col sm:flex-row items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold transition cursor-pointer ${
                    tab === id
                      ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                      : "text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  resetAndClose();
                  onOpenCrewComposer();
                }}
                className="flex min-h-[44px] flex-col sm:flex-row items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold text-[var(--signal-lavender)] hover:bg-white/5 cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                <span>יוצר</span>
              </button>
            </div>

            <form onSubmit={handleStructuredSubmit} className="mt-5 space-y-4">
              {tab === "image" && (
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files ?? []);
                      if (files.length > 0) {
                        setSubmitting(true);
                        const created = await onUploadFiles(files, {
                          creatorNames,
                          tags,
                          crateIds,
                          sourceUrl: sourceUrl.trim() || null,
                        });
                        resetFormFields();
                        if (created) {
                          setLandedItem(created);
                        } else {
                          onClose();
                        }
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-6 py-8 text-center transition hover:border-[var(--signal-buoy)] corrugated-ribs cursor-pointer"
                  >
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--signal-buoy)] text-[#090A0C]">
                      <Upload className="h-6 w-6" />
                    </span>
                    <span className="mt-3 text-sm font-extrabold text-[var(--harbor-ink)]">
                      {submitting
                        ? "פורק תמונות לרציף..."
                        : "בחר תמונות או צילומי מסך ברזולוציה מלאה"}
                    </span>
                    <span className="mt-1 text-xs text-[var(--harbor-ink-muted)]">
                      או גרור קבצים לחלון / הקש Cmd+V בכל מקום · Drag & Drop
                    </span>
                  </button>
                </div>
              )}

              {tab === "book" && (
                <CreatorTypeahead
                  label="חיפוש ספרים ב־OpenLibrary (מילוי אוטומטי של כריכה ומחבר)"
                  placeholder="הקלד שם ספר בעברית או באנגלית, למשל Interaction of Color..."
                  mode="book"
                  savedPeople={people}
                  selectedNames={[]}
                  onSelectBook={(book) => {
                    setTitle(book.name);
                    if (book.role && !creatorNames.includes(book.role)) {
                      setCreatorNames([book.role]);
                    }
                    if (book.year) setBookYear(book.year);
                    if (book.avatarUrl) setBookCoverUrl(book.avatarUrl);
                    if (book.externalUrl) setSourceUrl(book.externalUrl);
                  }}
                />
              )}

              {tab === "link" && (
                <div>
                  <label
                    htmlFor="load-url-input"
                    className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
                  >
                    כתובת קישור / אתר השראה · URL *
                  </label>
                  <input
                    id="load-url-input"
                    dir="ltr"
                    type="url"
                    required
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)]"
                  />
                  <p className="mt-1 text-xs text-[var(--harbor-ink-muted)]">
                    מחלץ אוטומטית תמונת תצוגה מקדימה (OpenGraph), כותרת ותקציר.
                  </p>
                </div>
              )}

              {tab === "quote" && (
                <div>
                  <label
                    htmlFor="load-quote-input"
                    className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
                  >
                    ציטוט / קטע השראה · Quote *
                  </label>
                  <textarea
                    id="load-quote-input"
                    required
                    rows={3}
                    value={quoteText}
                    onChange={(e) => setQuoteText(e.target.value)}
                    placeholder="כתוב או הדבק ציטוט, עיקרון עיצובי או מחשבה..."
                    className="mt-1.5 w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] p-3.5 text-sm text-[var(--harbor-ink)]"
                  />
                </div>
              )}

              {tab !== "image" && (
                <div>
                  <label
                    htmlFor="load-title-input"
                    className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
                  >
                    כותרת {tab === "book" ? "*" : "(אופציונלי — מתמלא אוטומטית)"}
                  </label>
                  <input
                    id="load-title-input"
                    type="text"
                    required={tab === "book"}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      tab === "book"
                        ? "למשל: Grid Systems in Graphic Design"
                        : "כותרת מותאמת אישית..."
                    }
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)]"
                  />
                </div>
              )}

              {/* Shared Tagging Fields: Creator + Link + Tags + Crates */}
              <CreatorTypeahead
                label="מעצב / אמן / יוצר / מחבר · Creator"
                savedPeople={people}
                selectedNames={creatorNames}
                onAddCreator={(c) => {
                  if (!creatorNames.includes(c.name)) {
                    setCreatorNames([...creatorNames, c.name]);
                  }
                }}
                onRemoveCreator={(name) =>
                  setCreatorNames(creatorNames.filter((n) => n !== name))
                }
              />

              {tab !== "link" && (
                <div>
                  <label
                    htmlFor="load-ref-url"
                    className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
                  >
                    קישור מקור (אופציונלי) · Source URL
                  </label>
                  <input
                    id="load-ref-url"
                    dir="ltr"
                    type="url"
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="load-tags-input"
                  className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
                >
                  תגיות אישיות · Personal Tags
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    id="load-tags-input"
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    placeholder="הקלד תגית והקש Enter..."
                    className="min-h-[44px] flex-1 rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)]"
                  />
                  <button
                    type="button"
                    onClick={addTag}
                    aria-label="הוסף תגית"
                    className="flex h-[44px] w-[44px] items-center justify-center rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] text-[var(--harbor-ink)] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
                {tags.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {tags.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTags(tags.filter((x) => x !== t))}
                        className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-[var(--harbor-ink)] cursor-pointer"
                      >
                        #{t} ×
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <span className="block text-xs font-bold text-[var(--harbor-ink-secondary)]">
                  שיוך ראשוני למכולות (ניתן גם מיד אחרי הפריקה):
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {crates.map((crate) => {
                    const active = crateIds.includes(crate.id);
                    const sw = SIGNAL_SWATCHES[crate.color];
                    return (
                      <button
                        key={crate.id}
                        type="button"
                        onClick={() =>
                          setCrateIds(
                            active
                              ? crateIds.filter((id) => id !== crate.id)
                              : [...crateIds, crate.id]
                          )
                        }
                        style={
                          active ? { backgroundColor: sw.bg, color: sw.ink } : undefined
                        }
                        className={`min-h-[34px] rounded-xl px-3 text-xs font-bold transition cursor-pointer ${
                          active
                            ? ""
                            : "border border-[var(--harbor-line)] bg-[var(--harbor-bg)] text-[var(--harbor-ink-secondary)]"
                        }`}
                      >
                        {crate.parentId ? `↳ ${crate.name}` : crate.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {tab !== "image" && (
                <div className="flex justify-end gap-2 pt-2">
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    disabled={submitting}
                    className="min-h-[46px] rounded-xl bg-[var(--signal-buoy)] px-6 text-sm font-extrabold text-[#090A0C] hover:brightness-105 disabled:opacity-60 cursor-pointer"
                  >
                    {submitting ? "פורק לרציף..." : "פרוק לרציף המטען · Berth Entry"}
                  </motion.button>
                </div>
              )}
            </form>
          </>
        )}
      </motion.div>
    </div>
  );
}
