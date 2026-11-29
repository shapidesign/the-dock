"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, Container, FolderPlus, Plus, X } from "lucide-react";
import {
  SIGNAL_COLOR_KEYS,
  SIGNAL_SWATCHES,
  type CargoItem,
  type Crate,
  type DockShapeKey,
  type SignalColorKey,
} from "@/lib/types";
import { DOCK_SHAPE_KEYS, DockShape, ForkliftSvg } from "@/components/shapes/DockShapes";

interface StowToCrateModalProps {
  item: CargoItem | null;
  crates: Crate[];
  onClose: () => void;
  onToggleCrateForItem: (item: CargoItem, crateId: string) => void;
  onCreateCrateAndStow: (
    item: CargoItem,
    input: {
      name: string;
      parentId: string | null;
      color: SignalColorKey;
      shape: DockShapeKey;
    }
  ) => void;
}

export function StowToCrateModal({
  item,
  crates,
  onClose,
  onToggleCrateForItem,
  onCreateCrateAndStow,
}: StowToCrateModalProps) {
  const [justLiftedId, setJustLiftedId] = useState<string | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newParentId, setNewParentId] = useState<string | null>(null);
  const [newColor, setNewColor] = useState<SignalColorKey>("orange");

  if (!item) return null;

  const topCrates = crates.filter((c) => !c.parentId);
  const subcratesOf = (parentId: string) =>
    crates.filter((c) => c.parentId === parentId);

  const handleToggle = (crateId: string) => {
    setJustLiftedId(crateId);
    onToggleCrateForItem(item, crateId);
    window.setTimeout(() => {
      setJustLiftedId((curr) => (curr === crateId ? null : curr));
    }, 520);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateCrateAndStow(item, {
      name: trimmed,
      parentId: newParentId,
      color: newColor,
      shape: DOCK_SHAPE_KEYS[crates.length % DOCK_SHAPE_KEYS.length],
    });
    setNewName("");
    setCreatingNew(false);
  };

  return (
    <div className="fixed inset-0 z-[115] flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`הוסף למכולה — ${item.title}`}
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-hull)] shadow-[var(--shadow-sheet)]"
      >
        {/* Header with Forklift Badge */}
        <div className="flex items-center justify-between border-b border-[var(--harbor-line)] bg-[#0D1016] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--signal-buoy)] text-[#090A0C]">
              <Container className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[var(--harbor-ink)]">
                הוסף למכולה ·{" "}
                <span className="font-medium text-[var(--harbor-ink-secondary)]">
                  Stow in Crate
                </span>
              </h2>
              <p className="truncate text-xs text-[var(--harbor-ink-muted)]">
                <bdi>{item.title}</bdi>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="סגור חלון שיוך למכולה"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--harbor-line)] text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Crate & Nested Sub-Crate Picker */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
          <p className="text-xs font-semibold text-[var(--harbor-ink-secondary)]">
            בחר מכולה אחת או יותר לאחסון הפריט (לחיצה מפעילה מלגזת העמסה):
          </p>

          <div className="space-y-2">
            {topCrates.map((crate) => {
              const selected = item.crateIds.includes(crate.id);
              const swatch = SIGNAL_SWATCHES[crate.color] ?? SIGNAL_SWATCHES.orange;
              const subs = subcratesOf(crate.id);
              const lifting = justLiftedId === crate.id;

              return (
                <div
                  key={crate.id}
                  className="rounded-2xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)]/70 p-2"
                >
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleToggle(crate.id)}
                    className={`flex min-h-[48px] w-full items-center justify-between rounded-xl px-3 py-2 text-start transition cursor-pointer ${
                      selected
                        ? "bg-white/[0.09] ring-1 ring-[var(--signal-buoy)]"
                        : "hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        style={{ backgroundColor: swatch.bg, color: swatch.ink }}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      >
                        {lifting ? (
                          <ForkliftSvg className="h-5 w-5" />
                        ) : (
                          <DockShape shape={crate.shape} className="h-4 w-4" />
                        )}
                      </span>
                      <span className="truncate text-sm font-bold text-[var(--harbor-ink)]">
                        <bdi>{crate.name}</bdi>
                      </span>
                    </div>

                    <span
                      className={`inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-extrabold transition ${
                        selected
                          ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                          : "border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] text-[var(--harbor-ink-secondary)]"
                      }`}
                    >
                      {selected ? (
                        <>
                          <Check className="h-3.5 w-3.5 stroke-[2.8]" />
                          <span>בתוך המכולה</span>
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          <span>הוסף</span>
                        </>
                      )}
                    </span>
                  </motion.button>

                  {/* Nested Sub-Crates */}
                  {subs.length > 0 && (
                    <div className="mt-1.5 mr-5 space-y-1 border-r-2 border-[var(--harbor-line-strong)] pr-3">
                      {subs.map((sub) => {
                        const subSelected = item.crateIds.includes(sub.id);
                        const subSwatch =
                          SIGNAL_SWATCHES[sub.color] ?? SIGNAL_SWATCHES.cobalt;
                        const subLifting = justLiftedId === sub.id;

                        return (
                          <motion.button
                            key={sub.id}
                            type="button"
                            whileTap={{ scale: 0.98 }}
                            onClick={() => handleToggle(sub.id)}
                            className={`flex min-h-[42px] w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-start transition cursor-pointer ${
                              subSelected
                                ? "bg-white/[0.09] ring-1 ring-[var(--signal-buoy)]"
                                : "hover:bg-white/[0.04]"
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                style={{
                                  backgroundColor: subSwatch.bg,
                                  color: subSwatch.ink,
                                }}
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                              >
                                {subLifting ? (
                                  <ForkliftSvg className="h-4 w-4" />
                                ) : (
                                  <DockShape
                                    shape={sub.shape}
                                    className="h-3.5 w-3.5"
                                  />
                                )}
                              </span>
                              <span className="truncate text-xs font-semibold text-[var(--harbor-ink)]">
                                {sub.name}
                              </span>
                            </div>

                            <span
                              className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-bold ${
                                subSelected
                                  ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                                  : "border border-[var(--harbor-line)] text-[var(--harbor-ink-secondary)]"
                              }`}
                            >
                              {subSelected ? "משויך ✓" : "+ תת־מכולה"}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Inline New Crate Builder */}
          <AnimatePresence initial={false}>
            {!creatingNew ? (
              <button
                type="button"
                onClick={() => setCreatingNew(true)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)]/50 px-4 text-xs font-bold text-[var(--harbor-ink-secondary)] hover:border-[var(--signal-buoy)] hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                <FolderPlus className="h-4 w-4 text-[var(--signal-buoy)]" />
                <span>צור מכולה חדשה והעמס אליה · New Crate</span>
              </button>
            ) : (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={handleCreate}
                className="space-y-3 rounded-2xl border border-[var(--signal-buoy)]/50 bg-[var(--harbor-berth)] p-3.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[var(--harbor-ink)]">
                    בניית מכולה חדשה
                  </span>
                  <button
                    type="button"
                    onClick={() => setCreatingNew(false)}
                    className="text-xs text-[var(--harbor-ink-muted)] hover:text-[var(--harbor-ink)] cursor-pointer"
                  >
                    ביטול
                  </button>
                </div>

                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="שם המכולה (למשל: טיפוגרפיה עברית · Hebrew Type)"
                  autoFocus
                  className="min-h-[42px] w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-3 text-sm text-[var(--harbor-ink)]"
                />

                <select
                  aria-label="מכולת אב (אופציונלי)"
                  value={newParentId ?? ""}
                  onChange={(e) => setNewParentId(e.target.value || null)}
                  className="min-h-[40px] w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3 text-xs text-[var(--harbor-ink-secondary)]"
                >
                  <option value="">מכולה ראשית · Top-Level Crate</option>
                  {topCrates.map((c) => (
                    <option key={c.id} value={c.id}>
                      תת־מכולה תחת: {c.name}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap gap-1.5">
                  {SIGNAL_COLOR_KEYS.slice(0, 8).map((cKey) => (
                    <button
                      key={cKey}
                      type="button"
                      onClick={() => setNewColor(cKey)}
                      aria-label={`צבע מכולה ${cKey}`}
                      style={{ backgroundColor: SIGNAL_SWATCHES[cKey].bg }}
                      className={`h-6 w-6 rounded-full cursor-pointer ${
                        newColor === cKey
                          ? "ring-2 ring-white ring-offset-2 ring-offset-[var(--harbor-berth)]"
                          : "opacity-80"
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  className="min-h-[42px] w-full rounded-xl bg-[var(--signal-buoy)] text-xs font-extrabold text-[#090A0C] cursor-pointer"
                >
                  צור מכולה ושייך פריט
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>

        {/* Footer Done Button */}
        <div className="flex items-center justify-between border-t border-[var(--harbor-line)] bg-[#0D1016] px-5 py-3.5">
          <span className="tabular-nums text-xs text-[var(--harbor-ink-secondary)]">
            משויך כעת ל־{item.crateIds.length} מכולות
          </span>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={onClose}
            className="min-h-[42px] rounded-xl bg-[var(--signal-buoy)] px-5 text-xs font-extrabold text-[#090A0C] cursor-pointer"
          >
            אישור וסגירה · Done
          </motion.button>
        </div>
      </motion.div>
    </div>
  );
}

interface PostEntryDockBannerProps {
  item: CargoItem | null;
  cratesById: Map<string, Crate>;
  onOpenStowModal: (item: CargoItem) => void;
  onInspect: (item: CargoItem) => void;
  onDismiss: () => void;
}

export function PostEntryDockBanner({
  item,
  cratesById,
  onOpenStowModal,
  onInspect,
  onDismiss,
}: PostEntryDockBannerProps) {
  return (
    <AnimatePresence>
      {item && (
        <motion.div
          role="region"
          aria-label="פריט חדש נפרק ברציף"
          initial={{ opacity: 0, y: 28, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.96 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:right-auto sm:left-6 sm:w-[430px] z-[108] overflow-hidden rounded-2xl border border-[var(--signal-buoy)]/60 bg-[#121620]/98 shadow-[var(--shadow-sheet)] backdrop-blur-md"
        >
          <div className="h-1.5 w-full quay-hazard" />
          <div className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-extrabold text-[var(--harbor-ink)]">
                  <bdi>{item.title}</bdi>
                </h3>
                <p className="mt-0.5 text-xs text-[var(--harbor-ink-secondary)]">
                  {item.crateIds.length > 0
                    ? `נפרק ושויך ל: ${item.crateIds
                        .map((cid) => cratesById.get(cid)?.name)
                        .filter(Boolean)
                        .join(" , ")}`
                    : "המטען נפרק ברציף — בחר מכולה לאחסון מהיר:"}
                </p>
              </div>

              <button
                type="button"
                onClick={onDismiss}
                aria-label="סגור הודעת פריקה"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--harbor-ink-muted)] hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3.5 flex items-center gap-2">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onOpenStowModal(item)}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--signal-buoy)] px-4 text-xs font-extrabold text-[#090A0C] shadow-xs hover:brightness-105 cursor-pointer"
              >
                <Container className="h-4 w-4" />
                <span>הוסף למכולה · Add to Crate</span>
              </motion.button>

              <button
                type="button"
                onClick={() => {
                  onInspect(item);
                  onDismiss();
                }}
                className="min-h-[42px] rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] px-3.5 text-xs font-bold text-[var(--harbor-ink)] hover:bg-[var(--harbor-berth-hover)] cursor-pointer"
              >
                ערוך תגיות
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
