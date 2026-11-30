"use client";

import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { Plus, X } from "lucide-react";
import {
  SIGNAL_COLOR_KEYS,
  SIGNAL_SWATCHES,
  type CargoItem,
  type Crate,
  type DockShapeKey,
  type SignalColorKey,
} from "@/lib/types";
import {
  LEVEL_NOUNS,
  MAX_CRATE_DEPTH,
  getCrateDepth,
  getDescendantCrateIds,
} from "@/lib/dock-utils";
import { DOCK_SHAPE_KEYS, DockShape, DockShapePicker } from "@/components/shapes/DockShapes";
import { CargoUnit, MiniUnitIcon, OpenUnitFrame, Parcel, swatchOf } from "./CargoUnits";
import { ForkliftRun, QuayStrip, type ForkliftTrip } from "./HarborScene";
import { EASE_OUT, MOTION } from "./motion";

interface DockStageProps {
  crates: Crate[];
  items: CargoItem[];
  currentId: string | null;
  closing: boolean;
  returningId: string | null;
  arrivingCrateIds: Set<string>;
  newItemIds: Set<string>;
  searchResults: CargoItem[] | null;
  searchLabel: string | null;
  onClearSearch: () => void;
  onOpenUnit: (id: string) => void;
  onEditUnit: (id: string) => void;
  onOpenItem: (id: string) => void;
  onRemoveFromHere: (item: CargoItem) => void;
  onCreateUnit: (input: { name: string; color: SignalColorKey; shape: DockShapeKey }) => void;
  onStow: (cargoId: string, crateId: string) => void;
}

export const DockStage = React.memo(function DockStage(props: DockStageProps) {
  const {
    crates,
    items,
    currentId,
    closing,
    returningId,
    arrivingCrateIds,
    newItemIds,
    searchResults,
    searchLabel,
    onClearSearch,
    onOpenUnit,
    onEditUnit,
    onOpenItem,
    onRemoveFromHere,
    onCreateUnit,
    onStow,
  } = props;

  const [trip, setTrip] = useState<(ForkliftTrip & { cargoId: string; crateId: string }) | null>(null);
  const [gulps, setGulps] = useState<Record<string, number>>({});
  const dragSource = useRef<{ x: number; y: number } | null>(null);
  const tripSeq = useRef(0);

  const current = currentId ? crates.find((c) => c.id === currentId) ?? null : null;
  const depth = current ? getCrateDepth(crates, current.id) : -1;

  const children = useMemo(
    () =>
      crates
        .filter((c) => (c.parentId ?? null) === currentId)
        .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt),
    [crates, currentId]
  );

  const subtreeCount = useMemo(() => {
    const map: Record<string, number> = {};
    for (const c of children) {
      const ids = new Set(getDescendantCrateIds(crates, c.id));
      map[c.id] = items.filter((i) => i.crateIds.some((id) => ids.has(id))).length;
    }
    return map;
  }, [children, crates, items]);

  const childColors = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const c of crates) {
      if (!c.parentId) continue;
      (map[c.parentId] ??= []).push(swatchOf(c.color).bg);
    }
    return map;
  }, [crates]);

  const looseItems = useMemo(
    () =>
      currentId
        ? items.filter((i) => i.crateIds.includes(currentId))
        : items.filter((i) => i.crateIds.length === 0),
    [currentId, items]
  );

  const handleDropCargo = (cargoId: string, target: HTMLElement, crateId: string) => {
    const item = items.find((i) => i.id === cargoId);
    if (!item || item.crateIds.includes(crateId)) {
      setGulps((g) => ({ ...g, [crateId]: (g[crateId] ?? 0) + 1 }));
      return;
    }
    const r = target.getBoundingClientRect();
    const to = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const from = dragSource.current ?? { x: to.x, y: window.innerHeight };
    setTrip({
      key: ++tripSeq.current,
      from,
      to,
      color: item.dominantColors?.[0] ?? "#C2826B",
      cargoId,
      crateId,
    });
  };

  const childDepth = depth + 1;
  const canAdd = childDepth <= MAX_CRATE_DEPTH;

  const usedUnitNames = useMemo(() => {
    const siblingNames = new Set(children.map((c) => c.name.trim().toLowerCase()));
    const counts = new Map<string, { name: string; count: number }>();
    for (const c of crates) {
      if (getCrateDepth(crates, c.id) !== childDepth) continue;
      const key = c.name.trim().toLowerCase();
      if (!key || siblingNames.has(key)) continue;
      const cur = counts.get(key) ?? { name: c.name.trim(), count: 0 };
      cur.count += 1;
      counts.set(key, cur);
    }
    return [...counts.values()]
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, 5)
      .map((x) => x.name);
  }, [childDepth, children, crates]);

  const units = (
    <AnimatePresence initial={false}>
      {children.map((c) => (
        <CargoUnit
          key={c.id}
          crate={c}
          depth={childDepth}
          count={subtreeCount[c.id] ?? 0}
          childColors={childColors[c.id] ?? []}
          arriving={arrivingCrateIds.has(c.id)}
          returning={returningId === c.id}
          gulpKey={gulps[c.id] ?? 0}
          onOpen={() => onOpenUnit(c.id)}
          onEdit={() => onEditUnit(c.id)}
          onDropCargo={(cargoId, el) => handleDropCargo(cargoId, el, c.id)}
        />
      ))}
    </AnimatePresence>
  );

  const parcels = (list: CargoItem[], showRemove = true) => (
    <div className="grid grid-cols-2 items-end gap-2.5 sm:flex sm:flex-wrap sm:gap-4">
      <AnimatePresence initial={false}>
        {list.map((item) => {
          const onlyHere = !currentId || item.crateIds.length <= 1;
          return (
            <Parcel
              key={item.id}
              item={item}
              isNew={newItemIds.has(item.id)}
              removeTitle={onlyHere ? "מחק פריט" : "הסר ממיקום זה"}
              onOpen={() => onOpenItem(item.id)}
              onRemove={showRemove ? () => onRemoveFromHere(item) : undefined}
              onDragCargo={(_, el) => {
                const r = el.getBoundingClientRect();
                dragSource.current = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
              }}
            />
          );
        })}
      </AnimatePresence>
    </div>
  );

  let level: React.ReactNode;

  if (searchResults) {
    level = (
      <QuayStrip>
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-[var(--harbor-ink-secondary)]">
            <span className="tabular-nums text-[var(--harbor-ink)]">{searchResults.length}</span> תוצאות
            {searchLabel && (
              <>
                {" · "}
                <bdi className="text-[var(--harbor-ink)]">{searchLabel}</bdi>
              </>
            )}
          </p>
          <button
            type="button"
            onClick={onClearSearch}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-white/8 px-3 text-xs font-bold text-[var(--harbor-ink)] hover:bg-white/14 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>נקה</span>
          </button>
        </div>
        {searchResults.length > 0 ? (
          parcels(searchResults)
        ) : (
          <p className="py-10 text-center text-sm text-[var(--harbor-ink-muted)]">לא נמצא מטען</p>
        )}
      </QuayStrip>
    );
  } else if (!current) {
    level = (
      <div className="space-y-5 sm:space-y-8">
        {looseItems.length > 0 && <QuayStrip>{parcels(looseItems)}</QuayStrip>}
        <div className="grid grid-cols-1 items-start gap-3 sm:flex sm:flex-wrap sm:justify-start sm:gap-x-6 sm:gap-y-10">
          {units}
          <AddUnitSlot depth={0} usedNames={usedUnitNames} onCreate={onCreateUnit} />
        </div>
        {children.length === 0 && looseItems.length === 0 && (
          <p className="text-center text-sm text-[var(--harbor-ink-muted)]">
            הנמל ריק. צרו אונייה ראשונה, גררו תמונות לכאן או הדביקו עם ⌘V
          </p>
        )}
      </div>
    );
  } else {
    level = (
      <OpenUnitFrame crate={current} depth={depth} closing={closing} onEdit={() => onEditUnit(current.id)}>
        <div className="space-y-4 sm:space-y-6">
          {(children.length > 0 || canAdd) && (
            <div className="grid grid-cols-2 items-start gap-2.5 sm:flex sm:flex-wrap sm:gap-x-5 sm:gap-y-6">
              {units}
              {canAdd && <AddUnitSlot depth={childDepth} usedNames={usedUnitNames} onCreate={onCreateUnit} />}
            </div>
          )}
          {looseItems.length > 0 && parcels(looseItems)}
          {children.length === 0 && looseItems.length === 0 && (
            <p className="text-sm text-[var(--harbor-ink-muted)]">
              ריק. גררו לכאן פריטים או הדביקו עם ⌘V
            </p>
          )}
        </div>
      </OpenUnitFrame>
    );
  }

  return (
    <LayoutGroup>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={searchResults ? "search" : currentId ?? "harbor"}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.18 } }}
          transition={{ duration: 0.25, ease: EASE_OUT }}
        >
          {level}
        </motion.div>
      </AnimatePresence>
      <AnimatePresence>
        {trip && (
          <ForkliftRun
            key={trip.key}
            trip={trip}
            onDone={() => {
              onStow(trip.cargoId, trip.crateId);
              setGulps((g) => ({ ...g, [trip.crateId]: (g[trip.crateId] ?? 0) + 1 }));
              setTrip(null);
            }}
          />
        )}
      </AnimatePresence>
    </LayoutGroup>
  );
});

/* ------------------------------------------------------------------ */
/* Ghost slot that turns into a tiny composer                          */
/* ------------------------------------------------------------------ */

const COMPOSER_COLORS: SignalColorKey[] = SIGNAL_COLOR_KEYS.filter((k) => k !== "charcoal");

function AddUnitSlot({
  depth,
  usedNames = [],
  onCreate,
}: {
  depth: number;
  usedNames?: string[];
  onCreate: (input: { name: string; color: SignalColorKey; shape: DockShapeKey }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState<SignalColorKey>("orange");
  const [shape, setShape] = useState<DockShapeKey>("container");
  const noun = LEVEL_NOUNS[depth];
  const openComposer = () => {
    setColor(COMPOSER_COLORS[Math.floor(Math.random() * COMPOSER_COLORS.length)]);
    setShape(DOCK_SHAPE_KEYS[Math.floor(Math.random() * DOCK_SHAPE_KEYS.length)]);
    setOpen(true);
  };
  const size = [
    "h-14 w-full sm:h-[137px] sm:w-[290px]",
    "h-14 w-full sm:h-[101px] sm:w-[210px]",
    "h-14 w-full sm:h-[129px] sm:w-[138px]",
    "h-14 w-full sm:h-[113px] sm:w-[124px]",
  ][depth];
  const matchingUsedNames = usedNames.filter(
    (n) => !name.trim() || n.toLowerCase().includes(name.trim().toLowerCase())
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate({ name: trimmed, color, shape });
    setName("");
    setOpen(false);
  };

  return (
    <motion.div data-dock-surface layout transition={MOTION.settle} className="col-span-full w-full sm:col-auto sm:w-auto sm:p-2">
      <AnimatePresence mode="wait" initial={false}>
        {!open ? (
          <div className="flex flex-col items-center gap-1.5 sm:gap-2">
            <motion.button
              key="ghost"
              type="button"
              onClick={openComposer}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.97 }}
              className={`${size} flex flex-row items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/15 text-[var(--harbor-ink-muted)] transition-colors hover:border-[var(--signal-buoy)] hover:text-[var(--harbor-ink)] sm:flex-col cursor-pointer`}
            >
              <span className="flex items-center gap-1.5">
                <Plus className="h-4 w-4" />
                <MiniUnitIcon depth={depth} className="h-5 w-6" />
              </span>
              <span className="text-xs font-bold">{noun.one} {depth === 2 ? "חדש" : "חדשה"}</span>
            </motion.button>
            <span aria-hidden="true" className="hidden h-5 sm:block" />
          </div>
        ) : (
          <motion.form
            key="form"
            onSubmit={submit}
            initial={{ opacity: 0, scale: 0.95, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={MOTION.settle}
            onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
            className="w-full space-y-3 rounded-2xl border border-white/12 bg-[#151a23] p-3 shadow-[var(--shadow-sheet)] sm:w-[250px]"
          >
            <div className="flex items-center gap-2">
              <span
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                style={{ backgroundColor: SIGNAL_SWATCHES[color].bg, color: SIGNAL_SWATCHES[color].ink }}
              >
                <DockShape shape={shape} className="h-4 w-4" />
              </span>
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={`שם ה${noun.one}`}
                aria-label={`שם ה${noun.one}`}
                maxLength={80}
                className="min-h-[40px] min-w-0 flex-1 rounded-lg bg-black/30 px-3 text-sm font-semibold text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]"
              />
            </div>
            {matchingUsedNames.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {matchingUsedNames.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setName(n)}
                    className="rounded-full border border-white/12 bg-white/6 px-2.5 py-0.5 text-[11px] font-bold text-[var(--harbor-ink-secondary)] hover:bg-white/14 hover:text-[var(--harbor-ink)] cursor-pointer"
                  >
                    + <bdi>{n}</bdi>
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="צבע">
              {COMPOSER_COLORS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={color === k}
                  aria-label={SIGNAL_SWATCHES[k].label}
                  onClick={() => setColor(k)}
                  style={{ backgroundColor: SIGNAL_SWATCHES[k].bg }}
                  className={`h-6 w-6 rounded-full transition cursor-pointer ${
                    color === k ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#151a23]" : "opacity-75 hover:opacity-100"
                  }`}
                />
              ))}
            </div>
            <DockShapePicker value={shape} onChange={setShape} accentColor={SIGNAL_SWATCHES[color].bg} />
            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[38px] flex-1 rounded-lg bg-[var(--signal-buoy)] text-xs font-extrabold text-[#090A0C] cursor-pointer"
              >
                {depth === 0 ? "הכנס לנמל" : "הורד במנוף"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[38px] rounded-lg px-3 text-xs font-bold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                ביטול
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
