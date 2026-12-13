"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { useModalDialog } from "@/hooks/useModalDialog";
import { Check, X } from "lucide-react";
import type { CargoItem, Crate, Person } from "@/lib/types";
import { CreatorTypeahead } from "@/components/cargo/CreatorTypeahead";
import { LocationField } from "@/components/cargo/LocationField";
import { MiniUnitIcon } from "@/components/harbor/CargoUnits";
import { Forklift } from "@/components/harbor/HarborScene";
import { TagField } from "@/components/harbor/TagPill";
import { MOTION } from "@/components/harbor/motion";

/** Four-level tree of ships > containers > crates > packages with toggles. */
export function CrateTree({
  crates,
  selectedIds,
  onToggle,
}: {
  crates: Crate[];
  selectedIds: string[];
  onToggle: (crateId: string) => void;
}) {
  const [lifting, setLifting] = useState<string | null>(null);

  const branch = (parentId: string | null, depth: number): React.ReactNode => {
    const nodes = crates
      .filter((c) => (c.parentId ?? null) === parentId)
      .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
    if (nodes.length === 0) return null;
    return (
      <ul className={depth > 0 ? "ms-4 border-s border-white/10 ps-2" : ""}>
        {nodes.map((c) => {
          const on = selectedIds.includes(c.id);
          return (
            <li key={c.id}>
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  setLifting(c.id);
                  window.setTimeout(() => setLifting((l) => (l === c.id ? null : l)), 600);
                  onToggle(c.id);
                }}
                aria-pressed={on}
                className={`my-0.5 flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-2.5 text-start transition cursor-pointer ${
                  on ? "bg-white/10 ring-1 ring-[var(--signal-buoy)]" : "hover:bg-white/5"
                }`}
              >
                <span className="relative flex h-6 w-8 items-center justify-center">
                  {lifting === c.id ? (
                    <motion.span initial={{ x: 10, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={MOTION.settle}>
                      <Forklift className="h-6 w-7" />
                    </motion.span>
                  ) : (
                    <MiniUnitIcon depth={depth} color={c.color} className="h-5 w-7" />
                  )}
                </span>
                <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere] text-sm font-bold leading-snug text-[var(--harbor-ink)]">
                  <bdi>{c.name}</bdi>
                </span>
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
                    on ? "bg-[var(--signal-buoy)] text-[#090A0C]" : "border border-white/20"
                  }`}
                >
                  {on && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                </span>
              </motion.button>
              {branch(c.id, depth + 1)}
            </li>
          );
        })}
      </ul>
    );
  };

  const tree = branch(null, 0);
  return tree ?? <p className="py-6 text-center text-sm text-[var(--harbor-ink-muted)]">אין עדיין אוניות בנמל</p>;
}

export function StowToCrateModal({
  item,
  crates,
  items,
  people,
  onClose,
  onToggleCrateForItem,
  onUpdateItem,
}: {
  item: CargoItem | null;
  crates: Crate[];
  items: CargoItem[];
  people: Person[];
  onClose: () => void;
  onToggleCrateForItem: (item: CargoItem, crateId: string) => void;
  onUpdateItem: (updated: CargoItem) => void;
}) {
  const dialogRef = useModalDialog<HTMLDivElement>(item !== null, onClose);
  if (!item) return null;
  return (
    <div className="cargo-viewport z-[115] flex items-end justify-center pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] sm:items-center sm:py-4">
      <div data-modal-backdrop className="fixed inset-0 bg-black/70" onClick={onClose} aria-hidden="true" />
      <motion.div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="שיבוץ וקטלוג"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={MOTION.settle}
        className="relative z-10 flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-white/12 bg-[var(--harbor-hull)] shadow-[var(--shadow-sheet)] sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-center justify-between gap-3 px-5 py-2 sm:py-4">
          <h2 className="min-w-0 break-words [overflow-wrap:anywhere] text-base font-extrabold leading-snug text-[var(--harbor-ink)]">
            שיבוץ · <bdi className="font-semibold text-[var(--harbor-ink-secondary)]">{item.title}</bdi>
          </h2>
          <button type="button" onClick={onClose} aria-label="סגור" className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-white/8 cursor-pointer sm:size-10">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-4">
          <CrateTree crates={crates} selectedIds={item.crateIds} onToggle={(id) => onToggleCrateForItem(item, id)} />
          <div className="space-y-3 border-t border-white/8 pt-3">
            <CreatorTypeahead
              label="יוצר"
              savedPeople={people}
              items={items}
              crateIds={item.crateIds}
              tags={item.tags}
              selectedNames={item.creatorNames}
              onAddCreator={(c) => {
                if (item.creatorNames.some((n) => n.toLowerCase() === c.name.toLowerCase())) return;
                onUpdateItem({
                  ...item,
                  creatorNames: [...item.creatorNames, c.name],
                  creatorIds: c.personId ? [...item.creatorIds, c.personId] : item.creatorIds,
                  updatedAt: Date.now(),
                });
              }}
              onRemoveCreator={(name) =>
                onUpdateItem({
                  ...item,
                  creatorNames: item.creatorNames.filter((n) => n !== name),
                  updatedAt: Date.now(),
                })
              }
            />
            <TagField
              label="תגיות"
              tags={item.tags}
              onChange={(tags) => onUpdateItem({ ...item, tags, updatedAt: Date.now() })}
              items={items}
              people={people}
              crateIds={item.crateIds}
              creatorNames={item.creatorNames}
              text={[item.title, item.notes, item.aiSummary].filter(Boolean).join(" ")}
              vector={item.vectorPreview}
              selfId={item.id}
              aiTags={item.suggestedTags}
              maxSuggestions={7}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <LocationField
                label="איפה נוצר"
                kind="origin"
                value={item.originLocation ?? null}
                items={items}
                onChange={(originLocation) =>
                  onUpdateItem({ ...item, originLocation, updatedAt: Date.now() })
                }
              />
              <LocationField
                label="איפה מצאתי"
                kind="found"
                value={item.foundLocation ?? null}
                items={items}
                onChange={(foundLocation) =>
                  onUpdateItem({ ...item, foundLocation, updatedAt: Date.now() })
                }
              />
            </div>
          </div>
        </div>
        <div className="shrink-0 border-t border-white/8 px-3 pt-3 pb-safe">
          <button type="button" onClick={onClose} className="min-h-[44px] w-full rounded-xl bg-[var(--signal-buoy)] text-sm font-extrabold text-[#090A0C] cursor-pointer">
            סיום
          </button>
        </div>
      </motion.div>
    </div>
  );
}
