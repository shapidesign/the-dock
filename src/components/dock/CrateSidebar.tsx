"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import {
  ChevronDown,
  ChevronLeft,
  FolderPlus,
  Inbox,
  Layers,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  SIGNAL_COLOR_KEYS,
  SIGNAL_SWATCHES,
  type Crate,
  type DockShapeKey,
  type SignalColorKey,
} from "@/lib/types";
import { getDescendantCrateIds, primaryBilingualLabel } from "@/lib/dock-utils";
import {
  DOCK_SHAPE_KEYS,
  DockShape,
  ForkliftSvg,
} from "@/components/shapes/DockShapes";

interface CrateSidebarProps {
  crates: Crate[];
  itemCountsByCrate: Record<string, number>;
  totalItems: number;
  unsortedCount: number;
  peopleCount: number;
  hasSyntheticCargo: boolean;
  activeView: "bay" | "people";
  selectedCrateId: string | null;
  onSelectAll: () => void;
  onSelectUnsorted: () => void;
  onSelectPeople: () => void;
  onSelectCrate: (crateId: string) => void;
  onCreateCrate: (input: {
    name: string;
    parentId: string | null;
    color: SignalColorKey;
    shape: DockShapeKey;
  }) => void;
  onDeleteCrate: (crateId: string) => void;
  onDropCargoOnCrate: (crateId: string, cargoId: string) => void;
  onClearSynthetic: () => void;
  desktopVisible?: boolean;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function CrateSidebar({
  crates,
  itemCountsByCrate,
  totalItems,
  unsortedCount,
  peopleCount,
  hasSyntheticCargo,
  activeView,
  selectedCrateId,
  onSelectAll,
  onSelectUnsorted,
  onSelectPeople,
  onSelectCrate,
  onCreateCrate,
  onDeleteCrate,
  onDropCargoOnCrate,
  onClearSynthetic,
  desktopVisible = true,
  mobileOpen = false,
  onCloseMobile,
}: CrateSidebarProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({
    "crate-industrial": true,
    "crate-swiss": true,
  });
  const [composerOpen, setComposerOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newParentId, setNewParentId] = useState<string | null>(null);
  const [newColor, setNewColor] = useState<SignalColorKey>("orange");
  const [newShape, setNewShape] = useState<DockShapeKey>("container");
  const [dragOverCrateId, setDragOverCrateId] = useState<string | null>(null);

  const childrenByParent = new Map<string | null, Crate[]>();
  for (const crate of crates) {
    const key = crate.parentId ?? null;
    const list = childrenByParent.get(key) ?? [];
    list.push(crate);
    childrenByParent.set(key, list);
  }

  const getRecursiveCount = (
    crateId: string,
    allItemsCountMap: Record<string, number>
  ) => {
    const ids = getDescendantCrateIds(crates, crateId);
    return ids.reduce((acc, id) => acc + (allItemsCountMap[id] ?? 0), 0);
  };

  const openSubcrateComposer = (parentId: string | null) => {
    setNewParentId(parentId);
    setNewColor(SIGNAL_COLOR_KEYS[(crates.length + 2) % SIGNAL_COLOR_KEYS.length]);
    setNewShape(DOCK_SHAPE_KEYS[(crates.length + 1) % DOCK_SHAPE_KEYS.length]);
    setComposerOpen(true);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateCrate({
      name: trimmed,
      parentId: newParentId,
      color: newColor,
      shape: newShape,
    });
    setNewName("");
    setNewParentId(null);
    setComposerOpen(false);
  };

  const renderCrateBranch = (parentId: string | null, depth: number) => {
    const branch = childrenByParent.get(parentId) ?? [];
    if (branch.length === 0) return null;

    return (
      <ul
        className={
          depth > 0
            ? "mt-0.5 mr-4 border-r border-[var(--harbor-line-strong)] pr-2 space-y-0.5"
            : "space-y-1"
        }
      >
        {branch.map((crate) => {
          const kids = childrenByParent.get(crate.id) ?? [];
          const hasKids = kids.length > 0;
          const isExpanded = expandedIds[crate.id] ?? true;
          const isSelected =
            activeView === "bay" && selectedCrateId === crate.id;
          const isDragTarget = dragOverCrateId === crate.id;
          const swatch = SIGNAL_SWATCHES[crate.color] ?? SIGNAL_SWATCHES.orange;
          const count = getRecursiveCount(crate.id, itemCountsByCrate);

          return (
            <li key={crate.id}>
              <div
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes("application/x-dock-cargo")) {
                    e.preventDefault();
                    setDragOverCrateId(crate.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverCrateId === crate.id) setDragOverCrateId(null);
                }}
                onDrop={(e) => {
                  setDragOverCrateId(null);
                  const cargoId = e.dataTransfer.getData("application/x-dock-cargo");
                  if (cargoId) {
                    e.preventDefault();
                    onDropCargoOnCrate(crate.id, cargoId);
                  }
                }}
                style={
                  isSelected
                    ? { boxShadow: `inset -3px 0 0 0 ${swatch.bg}` }
                    : undefined
                }
                className={`group flex min-h-[42px] items-center justify-between rounded-xl px-2 py-1 transition ${
                  isDragTarget
                    ? "bg-[var(--signal-buoy)]/20 ring-1 ring-[var(--signal-buoy)]"
                    : isSelected
                    ? "bg-[var(--harbor-elevated)] text-[var(--harbor-ink)]"
                    : "text-[var(--harbor-ink-secondary)] hover:bg-[var(--harbor-berth)] hover:text-[var(--harbor-ink)]"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                  {hasKids ? (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedIds((prev) => ({
                          ...prev,
                          [crate.id]: !isExpanded,
                        }))
                      }
                      aria-label={
                        isExpanded ? `כווץ ${crate.name}` : `הרחב ${crate.name}`
                      }
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--harbor-ink-muted)] hover:bg-white/5 hover:text-[var(--harbor-ink)] cursor-pointer"
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronLeft className="h-3.5 w-3.5" />
                      )}
                    </button>
                  ) : (
                    <span className="w-5 shrink-0" />
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onSelectCrate(crate.id);
                      onCloseMobile?.();
                    }}
                    className="flex min-w-0 flex-1 items-center gap-2.5 py-1 text-start cursor-pointer"
                  >
                    <span
                      style={{ backgroundColor: swatch.bg, color: swatch.ink }}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
                    >
                      {isDragTarget ? (
                        <ForkliftSvg className="h-4 w-4" />
                      ) : (
                        <DockShape shape={crate.shape} className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span
                      title={crate.name}
                      className="truncate text-sm font-semibold"
                    >
                      <bdi>{primaryBilingualLabel(crate.name)}</bdi>
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openSubcrateComposer(crate.id)}
                    title={`הוסף תת־מכולה בתוך ${crate.name}`}
                    aria-label={`הוסף תת־מכולה בתוך ${crate.name}`}
                    className="inline-flex opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 h-7 w-7 items-center justify-center rounded-lg text-[var(--harbor-ink-muted)] hover:bg-white/10 hover:text-[var(--harbor-ink)] transition-opacity cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCrate(crate.id)}
                    title={`מחק מכולה ${crate.name}`}
                    aria-label={`מחק מכולה ${crate.name}`}
                    className="inline-flex opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 h-7 w-7 items-center justify-center rounded-lg text-[var(--harbor-ink-muted)] hover:bg-[var(--status-danger)]/20 hover:text-[var(--status-danger)] transition-opacity cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <span className="tabular-nums min-w-[24px] rounded-md px-1.5 py-0.5 text-center font-mono text-xs text-[var(--harbor-ink-muted)]">
                    {count}
                  </span>
                </div>
              </div>

              {hasKids && isExpanded && renderCrateBranch(crate.id, depth + 1)}
            </li>
          );
        })}
      </ul>
    );
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[var(--harbor-hull)] border-l border-[var(--harbor-line)]">
      {/* Harbor Identity */}
      <div className="flex h-[64px] shrink-0 items-center justify-between border-b border-[var(--harbor-line)] px-4 corrugated-ribs">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--signal-buoy)] text-[#090A0C]">
            <DockShape shape="container" className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <span className="block text-base font-extrabold tracking-tight text-[var(--harbor-ink)]">
              הנמל ·{" "}
              <span className="font-semibold text-[var(--harbor-ink-secondary)]">
                The Dock
              </span>
            </span>
            <span className="block font-mono text-[10px] tracking-wider text-[var(--harbor-ink-muted)]">
              CARGO TERMINAL
            </span>
          </div>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="סגור תפריט מכולות"
            className="flex lg:hidden h-10 w-10 items-center justify-center rounded-xl text-[var(--harbor-ink-secondary)] hover:bg-[var(--harbor-berth)]"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Primary Berths (Chunked to 3 core destinations — Miller's Law) */}
      <nav aria-label="תצוגות הנמל" className="space-y-1 p-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            onSelectAll();
            onCloseMobile?.();
          }}
          className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-sm font-semibold transition cursor-pointer ${
            activeView === "bay" && selectedCrateId === null
              ? "bg-[var(--harbor-elevated)] text-[var(--harbor-ink)]"
              : "text-[var(--harbor-ink-secondary)] hover:bg-[var(--harbor-berth)] hover:text-[var(--harbor-ink)]"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Layers className="h-4 w-4 text-[var(--signal-buoy)]" />
            <span>כל רציף המטען · All Cargo</span>
          </span>
          <span className="tabular-nums font-mono text-xs text-[var(--harbor-ink-muted)]">
            {totalItems}
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            onSelectUnsorted();
            onCloseMobile?.();
          }}
          className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-sm font-semibold transition cursor-pointer ${
            activeView === "bay" && selectedCrateId === "__unsorted__"
              ? "bg-[var(--harbor-elevated)] text-[var(--harbor-ink)]"
              : "text-[var(--harbor-ink-secondary)] hover:bg-[var(--harbor-berth)] hover:text-[var(--harbor-ink)]"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Inbox className="h-4 w-4 text-[var(--signal-orange)]" />
            <span>רציף מיון · Unsorted</span>
          </span>
          <span
            className={`tabular-nums rounded-full px-2 py-0.5 font-mono text-xs ${
              unsortedCount > 0
                ? "bg-[var(--signal-orange)]/20 font-bold text-[var(--signal-orange)]"
                : "text-[var(--harbor-ink-muted)]"
            }`}
          >
            {unsortedCount}
          </span>
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => {
            onSelectPeople();
            onCloseMobile?.();
          }}
          className={`flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 text-sm font-semibold transition cursor-pointer ${
            activeView === "people"
              ? "bg-[var(--harbor-elevated)] text-[var(--harbor-ink)]"
              : "text-[var(--harbor-ink-secondary)] hover:bg-[var(--harbor-berth)] hover:text-[var(--harbor-ink)]"
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Users className="h-4 w-4 text-[var(--signal-lavender)]" />
            <span>צוות ויוצרים · Crew</span>
          </span>
          <span className="tabular-nums font-mono text-xs text-[var(--harbor-ink-muted)]">
            {peopleCount}
          </span>
        </motion.button>
      </nav>

      {/* Nested Crates & Sub-crates */}
      <div className="flex-1 overflow-y-auto border-t border-[var(--harbor-line)] px-3 py-4">
        <div className="mb-2.5 flex items-center justify-between px-2">
          <h2 className="text-xs font-bold tracking-wide text-[var(--harbor-ink-secondary)]">
            מכולות ותת־מכולות · Crates
          </h2>
          <button
            type="button"
            onClick={() => openSubcrateComposer(null)}
            aria-label="צור מכולה חדשה"
            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[var(--harbor-berth)] px-2.5 text-xs font-bold text-[var(--harbor-ink)] hover:bg-[var(--harbor-berth-hover)] cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5 text-[var(--signal-buoy)]" />
            <span>חדשה</span>
          </button>
        </div>

        {composerOpen && (
          <form
            onSubmit={handleCreateSubmit}
            className="mb-4 space-y-3 rounded-2xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] p-3.5"
          >
            <div>
              <label
                htmlFor="new-crate-name"
                className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]"
              >
                {newParentId
                  ? `תת־מכולה חדשה בתוך "${
                      crates.find((c) => c.id === newParentId)?.name ?? "מכולה"
                    }"`
                  : "שם המכולה · Crate Name"}
              </label>
              <input
                id="new-crate-name"
                type="text"
                required
                maxLength={80}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="למשל: טיפוגרפיה ואריזה · Packaging"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-3 text-sm text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]"
              />
            </div>

            <div>
              <label
                htmlFor="new-crate-parent"
                className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]"
              >
                מכולת אב (אופציונלי)
              </label>
              <select
                id="new-crate-parent"
                value={newParentId ?? ""}
                onChange={(e) => setNewParentId(e.target.value || null)}
                className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-2.5 text-xs text-[var(--harbor-ink)]"
              >
                <option value="">מכולה ראשית · Top-level</option>
                {crates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]">
                צבע איתות · Signal Color
              </span>
              <div className="mt-1.5 grid grid-cols-6 gap-1.5">
                {SIGNAL_COLOR_KEYS.map((colorKey) => {
                  const sw = SIGNAL_SWATCHES[colorKey];
                  return (
                    <button
                      key={colorKey}
                      type="button"
                      onClick={() => setNewColor(colorKey)}
                      aria-label={sw.label}
                      style={{ backgroundColor: sw.bg }}
                      className={`h-7 rounded-lg transition cursor-pointer ${
                        newColor === colorKey
                          ? "ring-2 ring-white ring-offset-2 ring-offset-[var(--harbor-berth)]"
                          : "opacity-80 hover:opacity-100"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]">
                סמל גיאומטרי · Shape
              </span>
              <div className="mt-1.5 grid grid-cols-8 gap-1">
                {DOCK_SHAPE_KEYS.slice(0, 8).map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => setNewShape(sk)}
                    aria-label={`צורה ${sk}`}
                    className={`flex h-8 items-center justify-center rounded-lg border transition cursor-pointer ${
                      newShape === sk
                        ? "border-[var(--signal-buoy)] bg-white/10 text-[var(--harbor-ink)]"
                        : "border-transparent text-[var(--harbor-ink-muted)] hover:bg-white/5"
                    }`}
                  >
                    <DockShape shape={sk} className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setComposerOpen(false);
                  setNewName("");
                }}
                className="min-h-[38px] rounded-xl px-3 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                ביטול
              </button>
              <button
                type="submit"
                className="min-h-[38px] rounded-xl bg-[var(--signal-buoy)] px-3.5 text-xs font-extrabold text-[#090A0C] hover:brightness-105 cursor-pointer"
              >
                צור מכולה
              </button>
            </div>
          </form>
        )}

        {crates.length === 0 ? (
          <p className="px-2 py-6 text-xs text-[var(--harbor-ink-muted)]">
            עדיין לא נבנו מכולות. לחץ על &ldquo;חדשה&rdquo; לארגון המטען שלך.
          </p>
        ) : (
          renderCrateBranch(null, 0)
        )}
      </div>

      {/* Footer Hint + Clear Starter Demo */}
      <div className="border-t border-[var(--harbor-line)] p-3 text-xs text-[var(--harbor-ink-muted)]">
        <div className="flex items-center justify-between gap-2">
          <span>גרור קבצים או הקש Cmd+V בכל מקום</span>
          {hasSyntheticCargo && (
            <button
              type="button"
              onClick={onClearSynthetic}
              className="shrink-0 rounded-lg border border-[var(--harbor-line)] px-2 py-1 text-[11px] font-semibold text-[var(--harbor-ink-secondary)] hover:bg-[var(--harbor-berth)] hover:text-[var(--harbor-ink)] cursor-pointer"
            >
              נקה דמו
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {desktopVisible && (
        <aside className="hidden lg:block w-[280px] shrink-0 h-dvh sticky top-0">
          {sidebarBody}
        </aside>
      )}

      {mobileOpen && (
        <div
          className="fixed inset-0 z-[90] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="ניווט מכולות"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="fixed inset-y-0 right-0 w-[86vw] max-w-[320px] shadow-[var(--shadow-sheet)]">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
}
