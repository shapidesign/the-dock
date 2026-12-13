"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { ChevronDown, Inbox, ListChecks, Plus, Search, Sparkles, Trash2, X } from "lucide-react";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import {
  CRATE_COLOR_KEYS,
  SIGNAL_SWATCHES,
  nextCrateColor,
  type CargoItem,
  type Crate,
  type DockShapeKey,
  type SignalColorKey,
} from "@/lib/types";
import {
  LEVEL_NOUNS,
  MAX_CRATE_DEPTH,
  countLabel,
  getCrateDepth,
  getDescendantCrateIds,
} from "@/lib/dock-utils";
import { DOCK_SHAPE_KEYS, DockShape, DockShapePicker } from "@/components/shapes/DockShapes";
import { CargoUnit, MiniUnitIcon, OpenUnitFrame, Parcel, swatchOf } from "./CargoUnits";
import {
  AccessRoadCart,
  AccessRoadRow,
  ForkliftRun,
  PIER_BUILD_SECONDS,
  Pier,
  QuayStrip,
  type ForkliftTrip,
} from "./HarborScene";
import { EASE_OUT, MOTION } from "./motion";

// ponytail: fixed ships per pier; a width-aware capacity would need measuring the row
const PIER_CAPACITY = 4;

interface DockStageProps {
  crates: Crate[];
  items: CargoItem[];
  currentId: string | null;
  closing: boolean;
  returningId: string | null;
  arrivingCrateIds: Set<string>;
  doomedCrateIds?: ReadonlySet<string>;
  newItemIds: Set<string>;
  searchResults: CargoItem[] | null;
  searchLabel: string | null;
  onClearSearch: () => void;
  /** Offered on an empty result when similarity search is off */
  onTrySimilar?: () => void;
  onOpenUnit: (id: string) => void;
  onEditUnit: (id: string) => void;
  onOpenItem: (id: string) => void;
  onCreateUnit: (input: { name: string; color: SignalColorKey; shape: DockShapeKey }) => void;
  onStow: (cargoId: string, crateId: string) => void;
  onDeleteItems: (ids: string[]) => void;
}

export const DockStage = React.memo(function DockStage(props: DockStageProps) {
  const {
    crates,
    items,
    currentId,
    closing,
    returningId,
    arrivingCrateIds,
    doomedCrateIds,
    newItemIds,
    searchResults,
    searchLabel,
    onClearSearch,
    onTrySimilar,
    onOpenUnit,
    onEditUnit,
    onOpenItem,
    onCreateUnit,
    onStow,
    onDeleteItems,
  } = props;

  const [trip, setTrip] = useState<(ForkliftTrip & { cargoIds: string[]; crateId: string }) | null>(null);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [gulps, setGulps] = useState<Record<string, number>>({});
  const dragSource = useRef<{ x: number; y: number } | null>(null);
  const tripSeq = useRef(0);
  const coarse = useCoarsePointer();
  const addHint = coarse ? "הוסיפו עם כפתור הפריקה" : "גררו לכאן קבצים, הדביקו עם ⌘V או לחצו פריקה";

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

  // Selection belongs to the level on screen; leaving it drops the selection
  const [selectionLevel, setSelectionLevel] = useState(currentId);
  if (selectionLevel !== currentId) {
    setSelectionLevel(currentId);
    setSelecting(false);
    setPicked(new Set());
  }
  const selectedIds = selecting ? looseItems.filter((i) => picked.has(i.id)).map((i) => i.id) : [];
  const anchorId = useRef<string | null>(null);
  // Plain/⌘ click toggles one parcel; Shift-click adds everything between the last pick and this one
  const pick = (id: string, shift: boolean) => {
    const order = looseItems.map((i) => i.id);
    const from = selecting && shift && anchorId.current ? order.indexOf(anchorId.current) : -1;
    const to = order.indexOf(id);
    setPicked((prev) => {
      const next = new Set(prev);
      if (from >= 0) order.slice(Math.min(from, to), Math.max(from, to) + 1).forEach((x) => next.add(x));
      else if (!next.delete(id)) next.add(id);
      return next;
    });
    anchorId.current = id;
    setSelecting(true);
  };

  const handleDropCargo = (cargoId: string, target: HTMLElement, crateId: string) => {
    // Dragging any selected parcel carries the whole selection
    const group = selectedIds.includes(cargoId) ? selectedIds : [cargoId];
    const cargoIds = group.filter((id) => !items.find((i) => i.id === id)?.crateIds.includes(crateId));
    const item = items.find((i) => i.id === cargoIds[0]);
    if (!item) {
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
      cargoIds,
      crateId,
    });
  };

  const moveSelected = (crateId: string) => {
    for (const id of selectedIds) onStow(id, crateId);
    setGulps((g) => ({ ...g, [crateId]: (g[crateId] ?? 0) + 1 }));
    setPicked(new Set());
  };

  const crateOptions = useMemo(() => {
    const out: { id: string; label: string }[] = [];
    const walk = (parentId: string | null, depth: number) => {
      for (const c of crates
        .filter((x) => (x.parentId ?? null) === parentId)
        .sort((a, b) => a.order - b.order || a.createdAt - b.createdAt)) {
        out.push({ id: c.id, label: `${"\u00A0\u00A0".repeat(depth)}${depth > 0 ? "› " : ""}${c.name}` });
        walk(c.id, depth + 1);
      }
    };
    walk(null, 0);
    return out;
  }, [crates]);

  const childDepth = depth + 1;
  const canAdd = childDepth <= MAX_CRATE_DEPTH;

  // A new pier is only "constructed" when a just-created ship overflows the last one, not on data load
  const pierCount = current ? 0 : Math.max(1, Math.ceil(children.length / PIER_CAPACITY));
  const [builtPiers, setBuiltPiers] = useState(pierCount);
  const [buildingPier, setBuildingPier] = useState<number | null>(null);
  // Set during render (not in an effect) so the new ship mounts already holding offshore
  if (pierCount !== builtPiers) {
    setBuiltPiers(pierCount);
    if (
      builtPiers > 0 &&
      pierCount > builtPiers &&
      children.some((c) => arrivingCrateIds.has(c.id)) &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setBuildingPier(pierCount - 1);
    }
  }
  useEffect(() => {
    if (buildingPier === null) return;
    const id = window.setTimeout(() => setBuildingPier(null), PIER_BUILD_SECONDS * 1000);
    return () => window.clearTimeout(id);
  }, [buildingPier]);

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

  const renderUnits = (list: Crate[], sailDelay = 0) => (
    <AnimatePresence initial={false}>
      {list.map((c) => (
        <CargoUnit
          key={c.id}
          crate={c}
          depth={childDepth}
          count={subtreeCount[c.id] ?? 0}
          childColors={childColors[c.id] ?? []}
          arriving={arrivingCrateIds.has(c.id)}
          returning={returningId === c.id}
          destroying={doomedCrateIds?.has(c.id) ?? false}
          gulpKey={gulps[c.id] ?? 0}
          sailDelay={sailDelay}
          onOpen={() => onOpenUnit(c.id)}
          onEdit={() => onEditUnit(c.id)}
          onDropCargo={(cargoId, el) => handleDropCargo(cargoId, el, c.id)}
        />
      ))}
    </AnimatePresence>
  );
  const units = renderUnits(children);

  const parcels = (list: CargoItem[], selectable = false) => (
    <div className="grid grid-cols-2 items-start gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(176px,1fr))] sm:gap-4">
      <AnimatePresence initial={false}>
        {list.map((item) => {
          const picking = selectable && selecting;
          return (
            <Parcel
              key={item.id}
              item={item}
              isNew={newItemIds.has(item.id)}
              selected={picking ? selectedIds.includes(item.id) : undefined}
              onOpen={(e) =>
                picking || (selectable && (e.shiftKey || e.metaKey || e.ctrlKey))
                  ? pick(item.id, e.shiftKey)
                  : onOpenItem(item.id)
              }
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

  const selectionBar = (
    <SelectionBar
      selecting={selecting}
      count={selectedIds.length}
      total={looseItems.length}
      targets={crateOptions.filter((t) => t.id !== currentId)}
      onToggleMode={() => {
        setSelecting((v) => !v);
        setPicked(new Set());
      }}
      onSelectAll={() =>
        setPicked(selectedIds.length === looseItems.length ? new Set() : new Set(looseItems.map((i) => i.id)))
      }
      onMove={moveSelected}
      onDelete={() => {
        onDeleteItems(selectedIds);
        setPicked(new Set());
      }}
    />
  );

  let level: React.ReactNode;

  if (searchResults) {
    level = (
      <QuayStrip>
        <div className="mb-4 flex items-center justify-between gap-3">
          <p className="text-sm font-bold text-[var(--harbor-ink-secondary)]">
            <span className="text-[var(--harbor-ink)]">{countLabel(searchResults.length, "תוצאה", "תוצאות", "f")}</span>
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
            className="inline-flex min-h-[44px] items-center gap-1 rounded-full bg-white/8 px-3.5 text-sm font-semibold text-[var(--harbor-ink)] hover:bg-white/14 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>נקה</span>
          </button>
        </div>
        {searchResults.length > 0 ? (
          parcels(searchResults)
        ) : (
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <Search className="h-6 w-6 text-[var(--harbor-ink-muted)]" aria-hidden="true" />
            <p className="text-base font-semibold text-[var(--harbor-ink)]">לא נמצא מטען</p>
            <p className="max-w-sm text-sm text-[var(--harbor-ink-secondary)]">
              נסו מילה אחרת, בדקו את האיות, או חפשו פריטים דומים במשמעות.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {onTrySimilar && (
                <button
                  type="button"
                  onClick={onTrySimilar}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--signal-buoy)] px-4 text-sm font-bold text-[#090A0C] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  חיפוש דומים ברוח
                </button>
              )}
              <button
                type="button"
                onClick={onClearSearch}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-white/8 px-4 text-sm font-semibold text-[var(--harbor-ink)] hover:bg-white/14 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
                ניקוי החיפוש והסינון
              </button>
            </div>
          </div>
        )}
      </QuayStrip>
    );
  } else if (!current) {
    // A full last pier sends the "new ship" slot out to open water, where its ship will get a new pier
    const lastPierFull = children.length > 0 && children.length % PIER_CAPACITY === 0;
    const addShip = <AddUnitSlot depth={0} usedNames={usedUnitNames} usedColors={children.map((c) => c.color)} onCreate={onCreateUnit} />;
    level = (
      <div className="relative space-y-5 sm:space-y-8">
        <AccessRoadCart />
        <AccessRoadRow first junction="quay">
          {looseItems.length > 0 ? (
            <SortingQuay>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-bold text-[var(--harbor-ink)]">
                  <Inbox className="h-4 w-4 text-[var(--harbor-ink-secondary)]" aria-hidden="true" />
                  לא ממוין
                  <span className="text-sm font-medium text-[var(--harbor-ink-muted)]">
                    {countLabel(looseItems.length, "פריט", "פריטים")}
                  </span>
                </h2>
              </div>
              {selectionBar}
              {parcels(looseItems, true)}
            </SortingQuay>
          ) : (
            <div
              data-dock-surface
              className="flex items-center gap-3 rounded-2xl border border-dashed border-white/12 px-4 py-3 text-sm text-[var(--harbor-ink-secondary)]"
            >
              <Inbox className="h-4 w-4 shrink-0" aria-hidden="true" />
              <p>
                <span className="font-semibold text-[var(--harbor-ink)]">לא ממוין: ריק.</span> כל פריט חדש נוחת כאן עד שתשבצו אותו. {addHint}.
              </p>
            </div>
          )}
        </AccessRoadRow>
        {Array.from({ length: pierCount }, (_, p) => {
          const building = buildingPier === p;
          return (
            <AccessRoadRow
              key={p}
              first={false}
              last={p === pierCount - 1 && !lastPierFull}
              junction="pier"
            >
              <Pier building={building}>
                <div className="grid grid-cols-2 items-start gap-x-3 gap-y-4 sm:flex sm:flex-wrap sm:justify-start sm:gap-x-6 sm:gap-y-10">
                  {renderUnits(
                    children.slice(p * PIER_CAPACITY, (p + 1) * PIER_CAPACITY),
                    building ? PIER_BUILD_SECONDS - 0.4 : 0
                  )}
                  {p === pierCount - 1 && !lastPierFull && addShip}
                </div>
              </Pier>
            </AccessRoadRow>
          );
        })}
        {lastPierFull && (
          <AccessRoadRow last junction={null}>
            {addShip}
          </AccessRoadRow>
        )}
        {children.length === 0 && looseItems.length === 0 && (
          <p className="text-center text-sm text-[var(--harbor-ink-secondary)]">
            הנמל ריק. צרו מכולה ראשונה כדי למיין לתוכה את ההשראות שלכם.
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
              {canAdd && <AddUnitSlot depth={childDepth} usedNames={usedUnitNames} usedColors={children.map((c) => c.color)} onCreate={onCreateUnit} />}
            </div>
          )}
          {looseItems.length > 0 && (
            <div>
              {selectionBar}
              {parcels(looseItems, true)}
            </div>
          )}
          {children.length === 0 && looseItems.length === 0 && (
            <p className="text-sm text-[var(--harbor-ink-secondary)]">
              המכולה ריקה. {addHint}.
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
            onDeliver={() => {
              for (const id of trip.cargoIds) onStow(id, trip.crateId);
              setPicked(new Set());
              setGulps((g) => ({ ...g, [trip.crateId]: (g[trip.crateId] ?? 0) + 1 }));
            }}
            onDone={() => setTrip(null)}
          />
        )}
      </AnimatePresence>
    </LayoutGroup>
  );
});

/* ------------------------------------------------------------------ */
/* Unsorted quay: scrolls so the ships stay on screen                  */
/* ------------------------------------------------------------------ */

// ponytail: cap is viewport minus the header, scene and one ship row; "הצג הכל" drops it
const QUAY_CAP = "max(14rem, calc(100dvh - var(--hud-h, 60px) - 148px - 22rem))";

function SortingQuay({ children }: { children: React.ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = scroller.current;
    if (!el || open) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 2);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [open]);

  return (
    <QuayStrip>
      <div
        ref={scroller}
        className={open ? undefined : "overflow-y-auto overscroll-contain py-1"}
        style={
          open
            ? undefined
            : {
                maxHeight: QUAY_CAP,
                maskImage: overflows
                  ? "linear-gradient(to bottom, black calc(100% - 1.25rem), transparent)"
                  : undefined,
                WebkitMaskImage: overflows
                  ? "linear-gradient(to bottom, black calc(100% - 1.25rem), transparent)"
                  : undefined,
              }
        }
      >
        {children}
      </div>
      {(overflows || open) && (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-white/8 px-3 text-xs font-semibold text-[var(--harbor-ink)] hover:bg-white/14 cursor-pointer"
          >
            <ChevronDown className={`h-3.5 w-3.5 transition ${open ? "rotate-180" : ""}`} />
            {open ? "כווץ" : "הצג הכל"}
          </button>
        </div>
      )}
    </QuayStrip>
  );
}

function SelectionBar({
  selecting,
  count,
  total,
  targets,
  onToggleMode,
  onSelectAll,
  onMove,
  onDelete,
}: {
  selecting: boolean;
  count: number;
  total: number;
  targets: { id: string; label: string }[];
  onToggleMode: () => void;
  onSelectAll: () => void;
  onMove: (crateId: string) => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const coarse = useCoarsePointer();
  const chip =
    "inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => {
          setConfirming(false);
          onToggleMode();
        }}
        aria-pressed={selecting}
        title="טיפ: Shift+לחיצה בוחרת טווח, ⌘+לחיצה מוסיפה פריט"
        className={`${chip} ${selecting ? "bg-[var(--signal-buoy)] text-[#090A0C]" : "bg-white/8 text-[var(--harbor-ink)] hover:bg-white/14"}`}
      >
        <ListChecks className="h-3.5 w-3.5" />
        {selecting ? "סיום בחירה" : "בחירה מרובה"}
      </button>
      {selecting && (
        <>
          <span className="text-xs font-semibold text-[var(--harbor-ink-secondary)]" aria-live="polite">
            <span className="tabular-nums text-[var(--harbor-ink)]">{count}</span> נבחרו
          </span>
          {!coarse && (
            <span className="hidden text-xs text-[var(--harbor-ink-muted)] md:inline">
              Shift+לחיצה בוחרת טווח · ⌘+לחיצה מוסיפה
            </span>
          )}
          <button type="button" onClick={onSelectAll} className={`${chip} bg-white/8 text-[var(--harbor-ink)] hover:bg-white/14`}>
            {count === total ? "נקה בחירה" : "בחר הכל"}
          </button>
          <select
            aria-label="העבר את הנבחרים אל"
            disabled={count === 0 || targets.length === 0}
            value=""
            onChange={(e) => e.target.value && onMove(e.target.value)}
            className={`${chip} max-w-[12rem] bg-white/8 text-[var(--harbor-ink)] hover:bg-white/14`}
          >
            <option value="">העבר אל…</option>
            {targets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          {confirming ? (
            <button
              type="button"
              onClick={() => {
                setConfirming(false);
                onDelete();
              }}
              className={`${chip} bg-[var(--status-danger-solid)] text-white`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              למחוק {count} לצמיתות?
            </button>
          ) : (
            <button
              type="button"
              disabled={count === 0}
              onClick={() => setConfirming(true)}
              className={`${chip} text-[var(--status-danger)] hover:bg-[var(--status-danger)]/12`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              מחק
            </button>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Ghost slot that turns into a tiny composer                          */
/* ------------------------------------------------------------------ */

const COMPOSER_COLORS: SignalColorKey[] = CRATE_COLOR_KEYS;

function AddUnitSlot({
  depth,
  usedNames = [],
  usedColors = [],
  onCreate,
}: {
  depth: number;
  usedNames?: string[];
  /** Sibling colors; a new unit starts on the first unused one */
  usedColors?: SignalColorKey[];
  onCreate: (input: { name: string; color: SignalColorKey; shape: DockShapeKey }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState<SignalColorKey>("orange");
  const [shape, setShape] = useState<DockShapeKey>("container");
  const noun = LEVEL_NOUNS[depth];
  const openComposer = () => {
    setColor(nextCrateColor(usedColors));
    setShape(DOCK_SHAPE_KEYS[Math.floor(Math.random() * DOCK_SHAPE_KEYS.length)]);
    setOpen(true);
  };
  const size = [
    "aspect-[240/118] w-full sm:aspect-auto sm:h-[137px] sm:w-[290px]",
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
    <motion.div
      data-dock-surface
      layout
      transition={MOTION.settle}
      className={`w-full sm:col-auto sm:w-auto sm:p-2 ${depth === 0 && !open ? "" : "col-span-full"}`}
    >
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
              className={`${size} flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-white/15 text-[var(--harbor-ink-muted)] transition-colors hover:border-[var(--signal-buoy)] hover:text-[var(--harbor-ink)] cursor-pointer ${depth === 0 ? "flex-col px-2 text-center" : "flex-row sm:flex-col"}`}
            >
              <span className="flex items-center gap-1.5">
                <Plus className="h-4 w-4" />
                <MiniUnitIcon depth={depth} className="h-5 w-6" />
              </span>
              <span className="text-xs font-semibold">{noun.one} חדשה</span>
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
                    className="rounded-full border border-white/12 bg-white/6 px-2.5 py-0.5 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:bg-white/14 hover:text-[var(--harbor-ink)] cursor-pointer"
                  >
                    + <bdi>{n}</bdi>
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="צבע">
              {COMPOSER_COLORS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={color === k}
                  aria-label={SIGNAL_SWATCHES[k].label}
                  onClick={() => setColor(k)}
                  style={{ backgroundColor: SIGNAL_SWATCHES[k].bg }}
                  className={`hit-44 relative h-8 w-8 rounded-full transition cursor-pointer ${
                    color === k ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#151a23]" : "opacity-75 hover:opacity-100"
                  }`}
                />
              ))}
            </div>
            <DockShapePicker value={shape} onChange={setShape} accentColor={SIGNAL_SWATCHES[color].bg} />
            <div className="flex gap-2">
              <button
                type="submit"
                className="min-h-[38px] flex-1 rounded-lg bg-[var(--signal-buoy)] text-xs font-bold text-[#090A0C] cursor-pointer"
              >
                {depth === 0 ? "הכנס לנמל" : "הורד במנוף"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-h-[38px] rounded-lg px-3 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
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
