"use client";

import React, { useEffect, useState } from "react";
import { motion, useAnimate, type Variants } from "motion/react";
import { Anchor, BookOpen, Link2, Pencil, Play, Quote, X } from "lucide-react";
import { fileBadge } from "@/lib/dock-utils";
import {
  SIGNAL_SWATCHES,
  type CargoItem,
  type Crate,
  type DockShapeKey,
  type SignalColorKey,
  type SignalSwatch,
} from "@/lib/types";
import { DockShape } from "@/components/shapes/DockShapes";
import { EASE_IN, EASE_OUT, MOTION, PARCEL_LAND_DELAY } from "./motion";

export const CARGO_MIME = "application/x-dock-cargo";

export function swatchOf(color: SignalColorKey): SignalSwatch {
  return SIGNAL_SWATCHES[color] ?? SIGNAL_SWATCHES.orange;
}

const svgOrigin = (x: string, y: string) =>
  ({ transformBox: "fill-box", transformOrigin: `${x} ${y}` }) as const;

/* ------------------------------------------------------------------ */
/* Closed unit visuals (react to parent "rest" / "hover" variants)     */
/* ------------------------------------------------------------------ */

interface VisualProps {
  sw: SignalSwatch;
  shape: DockShapeKey;
  childColors: string[];
}

function ShipVisual({ sw, shape, childColors }: VisualProps) {
  const boxes = childColors.slice(0, 6);
  return (
    <div className="relative w-full max-w-[340px] sm:w-[290px] sm:max-w-none">
      <motion.svg
        viewBox="0 0 240 118"
        className="block w-full overflow-visible"
        aria-hidden="true"
        variants={{ rest: { rotate: 0, y: 0 }, hover: { rotate: -1.6, y: -2 } }}
        transition={MOTION.settle}
        style={{ transformOrigin: "50% 92%" }}
      >
        {/* Deck cargo: one box per child container */}
        {boxes.length === 0 ? (
          <g opacity={0.35}>
            <rect x="34" y="52" width="40" height="17" rx="2" fill="none" stroke="#F4F5F7" strokeDasharray="4 3" />
            <rect x="80" y="52" width="40" height="17" rx="2" fill="none" stroke="#F4F5F7" strokeDasharray="4 3" />
          </g>
        ) : (
          boxes.map((c, i) => {
            const row = i < 3 ? 0 : 1;
            const col = i % 3;
            return (
              <motion.rect
                key={i}
                x={34 + col * 46}
                y={row === 0 ? 51 : 32}
                width="42"
                height="18"
                rx="2"
                fill={c}
                stroke="rgba(0,0,0,0.35)"
                strokeWidth="1"
                variants={{ rest: { y: 0 }, hover: { y: -1.5 - row } }}
                transition={{ ...MOTION.settle, delay: i * 0.02 }}
              />
            );
          })
        )}
        {/* Bridge house + funnel */}
        <rect x="178" y="30" width="36" height="40" rx="3" fill="#EEF0F3" />
        <rect x="183" y="36" width="26" height="6" rx="1.5" fill="#0B0E14" />
        <rect x="183" y="47" width="26" height="4" rx="1" fill="#0B0E14" opacity="0.5" />
        <rect x="190" y="14" width="12" height="17" rx="2" fill={sw.bg} />
        <rect x="190" y="18" width="12" height="3" fill="#0B0E14" opacity="0.6" />
        {/* Hull */}
        <path d="M6 70 H234 L216 106 Q214 110 209 110 H31 Q26 110 24 106 Z" fill={sw.bg} />
        <path d="M14 86 H226 L222 94 H18 Z" fill="rgba(0,0,0,0.22)" />
        <path d="M24 106 Q26 110 31 110 H209 Q214 110 216 106 L219 100 H21 Z" fill="#7A1E1E" opacity="0.85" />
        <circle cx="38" cy="78" r="2.4" fill={sw.ink} opacity="0.5" />
        <circle cx="48" cy="78" r="2.4" fill={sw.ink} opacity="0.5" />
      </motion.svg>
      <span
        className="pointer-events-none absolute end-[30%] top-[63%] flex h-6 w-6 items-center justify-center"
        style={{ color: sw.ink }}
      >
        <DockShape shape={shape} className="h-5 w-5" />
      </span>
      {/* Waterline ripple */}
      <svg viewBox="0 0 240 10" className="-mt-1 block w-full" aria-hidden="true">
        <path
          d="M0 5 Q10 0 20 5 T40 5 T60 5 T80 5 T100 5 T120 5 T140 5 T160 5 T180 5 T200 5 T220 5 T240 5"
          fill="none"
          stroke="rgba(160,200,255,0.28)"
          strokeWidth="1.5"
          className="harbor-wave-drift"
        />
      </svg>
    </div>
  );
}

function ContainerVisual({ sw, shape }: VisualProps) {
  return (
    <div className="relative w-full sm:w-[210px]" style={{ perspective: 600 }}>
      <svg viewBox="0 0 200 96" className="block w-full" aria-hidden="true">
        <defs>
          <pattern id={`ribs-${sw.key}`} width="9" height="96" patternUnits="userSpaceOnUse">
            <rect width="9" height="96" fill={sw.bg} />
            <rect x="6" width="3" height="96" fill="rgba(0,0,0,0.13)" />
          </pattern>
        </defs>
        <rect x="2" y="4" width="196" height="88" rx="3" fill={`url(#ribs-${sw.key})`} />
        {/* Smooth manifest placard on the left half so the logo reads cleanly away from the right-hand door */}
        <rect x="20" y="24" width="46" height="48" rx="8" fill={sw.bg} stroke="rgba(0,0,0,0.22)" strokeWidth="2" />
        <rect x="2" y="4" width="196" height="7" fill="rgba(0,0,0,0.22)" />
        <rect x="2" y="85" width="196" height="7" fill="rgba(0,0,0,0.3)" />
        {[2, 189].map((x) =>
          [4, 83].map((y) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="9" height="9" rx="1.5" fill="#0B0E14" opacity="0.55" />
          ))
        )}
      </svg>
      {/* Door end that cracks open on hover */}
      <motion.div
        className="absolute inset-y-[11%] start-[1%] w-[24%] rounded-[2px]"
        style={{
          backgroundColor: sw.bg,
          transformOrigin: "100% 50%",
          boxShadow: "inset -2px 0 0 rgba(0,0,0,0.25)",
        }}
        variants={{ rest: { rotateY: 0 }, hover: { rotateY: 28 } }}
        transition={MOTION.settle}
      >
        <span className="absolute inset-y-[8%] start-[30%] w-[3px] rounded bg-black/35" />
        <span className="absolute inset-y-[8%] start-[62%] w-[3px] rounded bg-black/35" />
      </motion.div>
      <span
        className="pointer-events-none absolute left-[10%] top-1/2 flex h-[50%] w-[23%] -translate-y-1/2 items-center justify-center"
        style={{ color: sw.shapeInk }}
      >
        <DockShape shape={shape} className="h-7 w-7" />
      </span>
    </div>
  );
}

function CrateVisual({ sw, shape }: VisualProps) {
  return (
    <div className="relative w-full sm:w-[138px]">
      <svg viewBox="0 0 120 112" className="block w-full overflow-visible" aria-hidden="true">
        <motion.g
          variants={{ rest: { y: 0, rotate: 0 }, hover: { y: -5, rotate: -4 } }}
          transition={MOTION.settle}
          style={svgOrigin("100%", "100%")}
        >
          <rect x="2" y="6" width="116" height="14" rx="2" fill={sw.bg} />
          <rect x="2" y="16" width="116" height="4" fill="rgba(0,0,0,0.25)" />
        </motion.g>
        <rect x="6" y="22" width="108" height="86" rx="2" fill={sw.bg} />
        {[44, 66, 88].map((y) => (
          <rect key={y} x="6" y={y} width="108" height="2" fill="rgba(0,0,0,0.13)" />
        ))}
        <path d="M14 30 L106 100 M106 30 L14 100" stroke="rgba(0,0,0,0.14)" strokeWidth="6" strokeLinecap="round" />
        {/* Solid center stencil plate so the crate icon never collides with the diagonal cross-braces */}
        <rect x="38" y="43" width="44" height="44" rx="8" fill={sw.bg} stroke="rgba(0,0,0,0.2)" strokeWidth="2" />
        <rect x="6" y="22" width="108" height="86" rx="2" fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth="5" />
      </svg>
      <span
        className="pointer-events-none absolute inset-x-0 top-[58%] flex -translate-y-1/2 justify-center"
        style={{ color: sw.shapeInk }}
      >
        <DockShape shape={shape} className="h-7 w-7" />
      </span>
    </div>
  );
}

function PackageVisual({ sw, shape }: VisualProps) {
  return (
    <div className="relative w-full sm:w-[124px]">
      <svg viewBox="0 0 110 100" className="block w-full overflow-visible" aria-hidden="true">
        <motion.path
          d="M8 30 L4 16 L54 16 L54 30 Z"
          fill={sw.bg}
          variants={{ rest: { rotate: 0 }, hover: { rotate: -16 } }}
          transition={MOTION.settle}
          style={svgOrigin("100%", "100%")}
        />
        <motion.path
          d="M56 30 L56 16 L106 16 L102 30 Z"
          fill={sw.bg}
          variants={{ rest: { rotate: 0 }, hover: { rotate: 16 } }}
          transition={MOTION.settle}
          style={svgOrigin("0%", "100%")}
        />
        <path d="M8 16 L54 16 L54 30 L8 30 Z M56 16 L102 16 L102 30 L56 30 Z" fill="rgba(0,0,0,0.18)" />
        <rect x="8" y="30" width="94" height="66" rx="2" fill={sw.bg} />
        <rect x="47" y="30" width="16" height="66" fill="rgba(255,255,255,0.28)" />
        <rect x="14" y="70" width="26" height="16" rx="2" fill="#F4F5F7" opacity="0.92" />
        <rect x="17" y="74" width="16" height="2" fill="#0B0E14" opacity="0.5" />
        <rect x="17" y="79" width="10" height="2" fill="#0B0E14" opacity="0.5" />
      </svg>
      <span
        className="pointer-events-none absolute end-[12%] top-[50%] -translate-y-1/2"
        style={{ color: sw.shapeInk }}
      >
        <DockShape shape={shape} className="h-6 w-6" />
      </span>
    </div>
  );
}

const VISUALS = [ShipVisual, ContainerVisual, CrateVisual, PackageVisual];

/* ------------------------------------------------------------------ */
/* Arrival props: crane cable + dust, mooring line                      */
/* ------------------------------------------------------------------ */

function CraneCable() {
  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[calc(100%-6px)] start-1/2 z-10 flex -translate-x-1/2 flex-col items-center"
      initial={{ scaleY: 1, opacity: 1 }}
      animate={{ scaleY: [1, 1, 0], opacity: [1, 1, 0] }}
      transition={{ duration: 1.5, times: [0, 0.55, 1], ease: EASE_IN }}
      style={{ transformOrigin: "50% 0%" }}
    >
      <span className="h-[320px] w-[2px] bg-[repeating-linear-gradient(180deg,#F4F5F7_0_5px,transparent_5px_8px)]" />
      <span className="h-2.5 w-10 rounded-sm bg-[var(--signal-orange)]" />
      <span className="flex w-12 justify-between">
        <span className="h-2.5 w-1 rounded-b bg-[var(--signal-buoy)]" />
        <span className="h-2.5 w-1 rounded-b bg-[var(--signal-buoy)]" />
      </span>
    </motion.div>
  );
}

function DustPuff() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-6 flex justify-between px-2">
      {[0, 1].map((i) => (
        <motion.span
          key={i}
          className="h-5 w-8 rounded-full bg-[#cfcbc4]/50 blur-[2px]"
          initial={{ opacity: 0, scale: 0.2, x: 0 }}
          animate={{ opacity: [0, 0.8, 0], scale: [0.2, 1.4, 1.9], x: i ? 14 : -14 }}
          transition={{ duration: 0.7, delay: 0.5, ease: EASE_OUT }}
        />
      ))}
    </div>
  );
}

function MooringLine() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 60 40"
      className="pointer-events-none absolute -top-5 end-2 h-10 w-16 overflow-visible"
    >
      <rect x="44" y="2" width="12" height="8" rx="3" fill="#2a303c" />
      <motion.path
        d="M50 8 Q30 30 8 34"
        fill="none"
        stroke="#d9c9a3"
        strokeWidth="2"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: [0, 1, 1], d: ["M50 8 Q30 34 8 34", "M50 8 Q30 34 8 34", "M50 8 Q30 22 8 34"] }}
        transition={{ duration: 2.4, times: [0.6, 0.8, 1], ease: EASE_OUT }}
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* CargoUnit: closed, tappable, droppable                               */
/* ------------------------------------------------------------------ */

export interface CargoUnitProps {
  crate: Crate;
  depth: number;
  count: number;
  childColors: string[];
  arriving?: boolean;
  returning?: boolean;
  gulpKey?: number;
  onOpen: () => void;
  onEdit?: () => void;
  onDropCargo: (cargoId: string, target: HTMLElement) => void;
}

export function CargoUnit({
  crate,
  depth,
  count,
  childColors,
  arriving = false,
  returning = false,
  gulpKey = 0,
  onOpen,
  onEdit,
  onDropCargo,
}: CargoUnitProps) {
  const [over, setOver] = useState(false);
  const [scope, animate] = useAnimate();
  const sw = swatchOf(crate.color);
  const Visual = VISUALS[Math.min(depth, 3)];
  const isShip = depth === 0;

  useEffect(() => {
    if (gulpKey && scope.current) {
      void animate(
        scope.current,
        { scale: [1, 1.08, 0.96, 1], y: [0, -4, 1, 0] },
        { duration: 0.55, ease: EASE_OUT }
      );
    }
  }, [animate, gulpKey, scope]);

  return (
    <motion.div
      data-dock-surface
      className="group/unit relative w-full min-w-0 sm:w-auto"
      initial={
        returning
          ? false
          : arriving
            ? isShip
              ? { x: -760 }
              : { y: -300 }
            : { opacity: 0, scale: 0.94 }
      }
      animate={{ x: 0, y: 0, opacity: 1, scale: 1 }}
      exit={
        isShip
          ? { x: -900, opacity: 0, transition: MOTION.sailOut }
          : { y: -320, opacity: 0, transition: { duration: 0.6, ease: EASE_IN } }
      }
      transition={arriving ? (isShip ? MOTION.sail : MOTION.bounce) : MOTION.settle}
    >
      {arriving && !isShip && <CraneCable />}
      {arriving && isShip && <MooringLine />}
      <motion.button
        type="button"
        layoutId={`unit-${crate.id}`}
        transition={MOTION.layout}
        onClick={onOpen}
        initial="rest"
        animate={over ? "hover" : "rest"}
        whileHover="hover"
        whileTap={{ scale: 0.97 }}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes(CARGO_MIME)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (!over) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          const id = e.dataTransfer.getData(CARGO_MIME);
          setOver(false);
          if (!id) return;
          e.preventDefault();
          e.stopPropagation();
      onDropCargo(id, e.currentTarget);
        }}
        aria-label={`${crate.name}, ${count} פריטים`}
        className="group flex w-full min-w-0 flex-col items-center gap-1.5 rounded-2xl p-1 outline-offset-4 cursor-pointer sm:w-auto sm:gap-2 sm:p-2"
      >
        <div ref={scope} className={over ? "drop-glow" : undefined}>
          <motion.div
            animate={arriving && isShip ? { rotate: [0, -2.4, 1.3, -0.4, 0] } : undefined}
            transition={{ delay: 1.45, duration: 1.1, ease: EASE_OUT }}
            style={{ transformOrigin: "50% 90%" }}
            className={isShip ? "vessel-bob" : undefined}
          >
            <Visual sw={sw} shape={crate.shape} childColors={childColors} />
          </motion.div>
        </div>
        <span className="flex max-w-full items-center gap-1.5 sm:max-w-[160px]">
          <span className="truncate text-sm font-bold text-[var(--harbor-ink)]">
            <bdi>{crate.name}</bdi>
          </span>
          <CountPill value={count} sw={sw} />
        </span>
      </motion.button>
      {onEdit && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          aria-label={`ערוך ${crate.name}`}
          title={`ערוך ${crate.name}`}
          className="absolute top-2 start-2 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-white/15 bg-[#090A0C]/80 text-[var(--harbor-ink-secondary)] opacity-100 transition hover:bg-[#090A0C] hover:text-[var(--harbor-ink)] sm:opacity-0 sm:group-hover/unit:opacity-100 sm:focus-visible:opacity-100 cursor-pointer"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}
      {arriving && !isShip && <DustPuff />}
    </motion.div>
  );
}

export function CountPill({ value, sw }: { value: number; sw: SignalSwatch }) {
  return (
    <span
      className="relative inline-flex h-5 min-w-5 items-center justify-center overflow-hidden rounded-full px-1.5 font-mono text-[11px] font-semibold tabular-nums"
      style={{ backgroundColor: sw.bg, color: sw.ink }}
    >
      <motion.span
        key={value}
        initial={{ y: -12, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={MOTION.bounce}
      >
        {value}
      </motion.span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Open frames: the current unit, zoomed in and opened                 */
/* ------------------------------------------------------------------ */

const contentVariants: Variants = {
  closed: { opacity: 0, y: 10, transition: { duration: 0.14 } },
  open: { opacity: 1, y: 0, transition: MOTION.reveal },
};

interface FrameProps {
  crate: Crate;
  depth: number;
  closing: boolean;
  onEdit?: () => void;
  children: React.ReactNode;
}

export function OpenUnitFrame({ crate, depth, closing, onEdit, children }: FrameProps) {
  const sw = swatchOf(crate.color);
  const Frame = [ShipFrame, ContainerFrame, CrateFrame, PackageFrame][Math.min(depth, 3)];
  return (
    <motion.section
      data-dock-surface
      layoutId={`unit-${crate.id}`}
      transition={MOTION.layout}
      initial="closed"
      animate={closing ? "closed" : "open"}
      className="relative w-full"
      aria-label={crate.name}
    >
      <Frame sw={sw} shape={crate.shape} name={crate.name} onEdit={onEdit}>
        <motion.div variants={contentVariants}>{children}</motion.div>
      </Frame>
    </motion.section>
  );
}

interface FrameShellProps {
  sw: SignalSwatch;
  shape: DockShapeKey;
  name: string;
  onEdit?: () => void;
  children: React.ReactNode;
}

function UnitNameplate({
  sw,
  shape,
  name,
  onEdit,
  className = "",
}: {
  sw: SignalSwatch;
  shape: DockShapeKey;
  name: string;
  onEdit?: () => void;
  className?: string;
}) {
  const inner = (
    <>
      <span
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px]"
        style={{ backgroundColor: sw.bg, color: sw.ink }}
      >
        <DockShape shape={shape} className="h-4 w-4" />
      </span>
      <span className="max-w-[54vw] truncate text-xs font-extrabold text-[var(--harbor-ink)] sm:max-w-[260px]">
        <bdi>{name}</bdi>
      </span>
      {onEdit && <Pencil className="h-3 w-3 shrink-0 text-[var(--harbor-ink-secondary)]" />}
    </>
  );
  const cls = `inline-flex h-8 items-center gap-2 rounded-lg border-2 bg-[#0E1219] px-2 shadow-sm ${className}`;
  return onEdit ? (
    <button
      type="button"
      onClick={onEdit}
      aria-label={`ערוך ${name}`}
      style={{ borderColor: sw.bg }}
      className={`${cls} transition hover:bg-[#171d29] cursor-pointer`}
    >
      {inner}
    </button>
  ) : (
    <span style={{ borderColor: sw.bg }} className={cls}>
      {inner}
    </span>
  );
}

function ShipFrame({ sw, shape, name, onEdit, children }: FrameShellProps) {
  const hatch = (side: 1 | -1): Variants => ({
    closed: { x: "0%", transition: MOTION.close },
    open: { x: `${side * 104}%`, transition: MOTION.open },
  });
  return (
    <div className="relative pt-14">
      <div className="absolute top-3 start-4 z-20">
        <UnitNameplate sw={sw} shape={shape} name={name} onEdit={onEdit} />
      </div>
      {/* Bridge house rides on the deck */}
      <div aria-hidden="true" className="absolute top-0 end-6 flex flex-col items-center">
        <span className="h-5 w-5 rounded-t-sm" style={{ backgroundColor: sw.bg }} />
        <span className="flex h-11 w-24 flex-col gap-1.5 rounded-t-md bg-[#EEF0F3] p-2">
          <span className="h-2 rounded-sm bg-[#0B0E14]" />
          <span className="h-1.5 rounded-sm bg-[#0B0E14]/50" />
        </span>
      </div>
      <div
        className="relative overflow-hidden rounded-t-[22px] border-x-[6px] border-t-[6px] bg-[#121722]"
        style={{ borderColor: sw.bg }}
      >
        <div className="relative min-h-32 p-3 sm:min-h-[260px] sm:p-6">{children}</div>
        <motion.div
          aria-hidden="true"
          variants={hatch(1)}
          className="corrugated-ribs pointer-events-none absolute inset-y-0 start-0 w-1/2"
          style={{ backgroundColor: sw.bg, boxShadow: "inset -3px 0 0 rgba(0,0,0,0.3)" }}
        />
        <motion.div
          aria-hidden="true"
          variants={hatch(-1)}
          className="corrugated-ribs pointer-events-none absolute inset-y-0 end-0 w-1/2"
          style={{ backgroundColor: sw.bg, boxShadow: "inset 3px 0 0 rgba(0,0,0,0.3)" }}
        />
      </div>
      {/* Hull */}
      <div className="relative">
        <svg viewBox="0 0 1000 110" preserveAspectRatio="none" className="block h-20 w-full sm:h-24" aria-hidden="true">
          <path d="M0 0 H1000 L955 96 Q950 108 936 108 H64 Q50 108 45 96 Z" fill={sw.bg} />
          <path d="M18 40 H982 L974 58 H26 Z" fill="rgba(0,0,0,0.2)" />
          <path d="M45 96 Q50 108 64 108 H936 Q950 108 955 96 L962 82 H38 Z" fill="#7A1E1E" opacity="0.9" />
        </svg>
        <span className="absolute inset-y-0 start-[8%] flex items-center" style={{ color: sw.ink }}>
          <DockShape shape={shape} className="h-8 w-8" />
        </span>
      </div>
      <WaterRipples />
    </div>
  );
}

function ContainerFrame({ sw, shape, name, onEdit, children }: FrameShellProps) {
  const door = (side: 1 | -1): Variants => ({
    closed: { x: 0, transition: MOTION.close },
    // Physical translate, then clipped. A Y-rotation hinged with start/end folded both doors into the hold.
    open: { x: side === 1 ? "-105%" : "105%", transition: MOTION.open },
  });
  return (
    <div className="relative rounded-[14px] p-2.5 pt-5 sm:p-3 sm:pt-5" style={{ backgroundColor: sw.bg }}>
      {["top-1 start-1", "top-1 end-1", "bottom-1 start-1", "bottom-1 end-1"].map((pos) => (
        <span key={pos} aria-hidden="true" className={`absolute ${pos} h-3 w-3 rounded-[3px] bg-black/45`} />
      ))}
      <div className="absolute -top-3.5 start-5 z-20">
        <UnitNameplate sw={sw} shape={shape} name={name} onEdit={onEdit} />
      </div>
      {/* Clip swung doors. dir=ltr so hinges stay on the outer edges in RTL. */}
      <div className="relative overflow-hidden rounded-md bg-[#0E1219]">
        <div dir="rtl" className="corrugated-ribs relative min-h-32 rounded-md p-3 sm:min-h-[260px] sm:p-6">
          {children}
        </div>
        <div aria-hidden="true" dir="ltr" className="pointer-events-none absolute inset-0" style={{ perspective: 1600 }}>
        {[
          { side: 1 as const, edge: "left-0" },
          { side: -1 as const, edge: "right-0" },
        ].map(({ side, edge }) => (
          <motion.div
            key={side}
            aria-hidden="true"
            variants={door(side)}
            className={`absolute inset-y-0 w-1/2 ${edge}`}
            style={{
              backgroundColor: sw.bg,
              backgroundImage:
                "repeating-linear-gradient(90deg, rgba(0,0,0,0.12) 0 4px, transparent 4px 12px)",
            }}
          >
            <span className="absolute inset-y-[6%] start-[38%] w-1 rounded bg-black/35" />
            <span className="absolute inset-y-[6%] start-[62%] w-1 rounded bg-black/35" />
            <span className="absolute top-1/2 start-[34%] h-6 w-3 -translate-y-1/2 rounded-sm bg-black/40" />
          </motion.div>
        ))}
        </div>
      </div>
    </div>
  );
}

function CrateFrame({ sw, shape, name, onEdit, children }: FrameShellProps) {
  const planks = `repeating-linear-gradient(180deg, transparent 0 34px, rgba(0,0,0,0.16) 34px 37px)`;
  return (
    <div className="relative pt-9">
      <div className="absolute top-0.5 start-4 z-20">
        <UnitNameplate sw={sw} shape={shape} name={name} onEdit={onEdit} />
      </div>
      <motion.div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 z-10 h-7 rounded-md"
        style={{ backgroundColor: sw.bg, boxShadow: "inset 0 -5px 0 rgba(0,0,0,0.25)", transformOrigin: "100% 100%" }}
        variants={{
          closed: { y: 30, x: 0, rotate: 0, transition: MOTION.close },
          open: { y: -6, x: "4%", rotate: -5, transition: { ...MOTION.bounce, delay: 0.1 } },
        }}
      />
      <div
        className="relative overflow-hidden rounded-md border-[7px]"
        style={{ borderColor: sw.bg, backgroundColor: "#141820", backgroundImage: planks }}
      >
        <div className="relative min-h-32 p-3 sm:min-h-[240px] sm:p-6">{children}</div>
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-center"
          style={{ backgroundColor: sw.bg, backgroundImage: planks, color: sw.shapeInk }}
          variants={{
            closed: { y: "0%", transition: MOTION.close },
            open: { y: "102%", transition: MOTION.open },
          }}
        >
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <path d="M4 4 L96 96 M96 4 L4 96" stroke="rgba(0,0,0,0.16)" strokeWidth="16" vectorEffect="non-scaling-stroke" />
          </svg>
          <DockShape shape={shape} className="relative h-12 w-12" />
        </motion.div>
      </div>
    </div>
  );
}

function PackageFrame({ sw, shape, name, onEdit, children }: FrameShellProps) {
  const flap = (top: boolean): Variants => ({
    closed: { rotateX: 0, transition: MOTION.close },
    open: { rotateX: top ? 118 : -118, transition: { ...MOTION.open, delay: 0.16 } },
  });
  return (
    <div className="relative rounded-lg p-2.5 pt-5" style={{ backgroundColor: sw.bg }}>
      <div className="absolute -top-3.5 start-4 z-20">
        <UnitNameplate sw={sw} shape={shape} name={name} onEdit={onEdit} />
      </div>
      <div className="relative rounded-md bg-[#141820]" style={{ perspective: 1400 }}>
        <div className="relative min-h-32 p-3 sm:min-h-[220px] sm:p-6">{children}</div>
        {[true, false].map((top) => (
          <motion.div
            key={String(top)}
            aria-hidden="true"
            variants={flap(top)}
            className={`pointer-events-none absolute inset-x-0 h-1/2 ${top ? "top-0" : "bottom-0"}`}
            style={{
              transformOrigin: top ? "50% 0%" : "50% 100%",
              backgroundColor: sw.bg,
              boxShadow: top ? "inset 0 -2px 0 rgba(0,0,0,0.25)" : "inset 0 2px 0 rgba(0,0,0,0.25)",
            }}
          >
            {top && (
              <span className="absolute bottom-3 end-6" style={{ color: sw.shapeInk }}>
                <DockShape shape={shape} className="h-8 w-8" />
              </span>
            )}
          </motion.div>
        ))}
        {/* Packing tape tears first */}
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 start-1/2 w-12 -translate-x-1/2 bg-white/30"
          style={{ transformOrigin: "50% 50%" }}
          variants={{
            closed: { scaleY: 1, opacity: 1, transition: MOTION.close },
            open: { scaleY: 0, opacity: 0, transition: { duration: 0.14, delay: 0.08, ease: EASE_IN } },
          }}
        />
      </div>
    </div>
  );
}

export function WaterRipples({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 16" preserveAspectRatio="none" className={`block h-3 w-full ${className}`} aria-hidden="true">
      <path
        d="M0 8 Q10 2 20 8 T40 8 T60 8 T80 8 T100 8 T120 8 T140 8 T160 8 T180 8 T200 8 T220 8 T240 8 T260 8 T280 8 T300 8 T320 8 T340 8 T360 8 T380 8 T400 8"
        fill="none"
        stroke="rgba(160,200,255,0.3)"
        strokeWidth="1.5"
        className="harbor-wave-drift"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Parcel: one item sitting on a pallet                                 */
/* ------------------------------------------------------------------ */

function parcelVisual(item: CargoItem) {
  const img =
    item.thumbUrl ||
    (item.kind === "image" ? item.downloadUrl : null) ||
    item.bookMeta?.coverUrl ||
    item.linkMeta?.previewImage;
  if (item.kind === "file" && !img) return <DocumentSheet item={item} />;
  if (img) {
    const ratio =
      item.width && item.height ? Math.min(1.5, Math.max(0.66, item.height / item.width)) : item.kind === "book" ? 1.45 : 1;
    return (
      <span className="relative block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={img}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className="block w-full object-cover"
          style={{ aspectRatio: `1 / ${ratio}` }}
        />
        {item.mimeType?.startsWith("video/") && (
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
              <Play className="h-4 w-4 translate-x-px fill-current" />
            </span>
          </span>
        )}
      </span>
    );
  }
  const bg = item.dominantColors?.[0] ?? "#F96928";
  if (item.kind === "quote") {
    return (
      <div className="flex aspect-square flex-col justify-between p-3" style={{ backgroundColor: bg, color: "#0B0C0E" }}>
        <Quote className="h-6 w-6" />
        <p className="line-clamp-3 text-[12px] font-bold leading-snug">
          <bdi>{item.quoteText || item.title}</bdi>
        </p>
      </div>
    );
  }
  const Icon = item.kind === "book" ? BookOpen : Link2;
  return (
    <div className="flex aspect-square items-center justify-center" style={{ backgroundColor: bg, color: "#0B0C0E" }}>
      <Icon className="h-10 w-10" />
    </div>
  );
}

/** A paper document with a folded corner, extension stamp, title, and text lines. */
function DocumentSheet({ item }: { item: CargoItem }) {
  const { ext, color } = fileBadge(item);
  return (
    <span className="relative flex aspect-[3/4] flex-col justify-between bg-[#F4F1EA] p-2.5 pb-8 text-start text-[#1A1C20]">
      <span
        aria-hidden="true"
        className="absolute end-0 top-0 h-5 w-5"
        style={{ background: `linear-gradient(225deg, #0B0C0E 50%, ${color}99 50%)` }}
      />
      <span className="space-y-1.5 pe-3">
        <span className="line-clamp-3 block text-[11px] font-extrabold leading-snug text-[#14161A]">
          <bdi>{item.title}</bdi>
        </span>
        {item.textExcerpt ? (
          <span dir="auto" className="line-clamp-4 block whitespace-pre-line text-[8.5px] leading-[1.35] text-black/70">
            {item.textExcerpt.slice(0, 220)}
          </span>
        ) : (
          <span aria-hidden="true" className="block space-y-1.5 pt-1">
            {[88, 72, 82, 56].map((w) => (
              <span key={w} className="block h-[2.5px] rounded-full bg-black/14" style={{ width: `${w}%` }} />
            ))}
          </span>
        )}
      </span>
      <span
        className="absolute bottom-2 start-2 rounded-[4px] px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wide text-[#0B0C0E]"
        style={{ backgroundColor: color }}
      >
        {ext}
      </span>
    </span>
  );
}

export function Parcel({
  item,
  isNew = false,
  removeTitle = "הסר מכאן",
  onOpen,
  onRemove,
  onDragCargo,
}: {
  item: CargoItem;
  isNew?: boolean;
  removeTitle?: string;
  onOpen: () => void;
  onRemove?: () => void;
  onDragCargo?: (item: CargoItem, el: HTMLElement) => void;
}) {
  return (
    <div
      data-dock-surface
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(CARGO_MIME, item.id);
        e.dataTransfer.effectAllowed = "move";
        onDragCargo?.(item, e.currentTarget);
      }}
      className="group/parcel relative w-full sm:w-[138px]"
    >
      <motion.button
        type="button"
        onClick={onOpen}
        aria-label={item.title}
        initial={isNew ? { y: -70, opacity: 0, rotate: -4 } : { opacity: 0, y: 8 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.18 } }}
        transition={isNew ? { ...MOTION.bounce, delay: PARCEL_LAND_DELAY } : MOTION.settle}
        whileHover={{ y: -5 }}
        whileTap={{ scale: 0.96 }}
        className="group block w-full cursor-grab active:cursor-grabbing"
      >
        <div className="overflow-hidden rounded-[10px] bg-[#1b202b] shadow-[0_10px_18px_-10px_rgba(0,0,0,0.9)] ring-1 ring-white/10 transition-shadow group-hover:shadow-[0_18px_26px_-12px_rgba(0,0,0,0.95)]">
          {parcelVisual(item)}
        </div>
        <Pallet />
      </motion.button>
      {onRemove && (
        <button
          type="button"
          draggable={false}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          aria-label={`${removeTitle}: ${item.title}`}
          title={removeTitle}
          className="absolute top-1.5 start-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-white/15 bg-[#090A0C]/85 text-white/80 opacity-100 shadow-sm transition hover:border-[var(--status-danger)]/60 hover:bg-[var(--status-danger)] hover:text-white sm:opacity-0 sm:group-hover/parcel:opacity-100 sm:focus-visible:opacity-100 cursor-pointer"
        >
          <X className="h-3.5 w-3.5 stroke-[2.5]" />
        </button>
      )}
    </div>
  );
}

export function Pallet() {
  return (
    <span aria-hidden="true" className="mx-1 mt-0.5 flex flex-col">
      <span className="h-1.5 rounded-[2px] bg-[repeating-linear-gradient(90deg,#8a6a45_0_14px,#6f5336_14px_16px)]" />
      <span className="flex justify-between px-1">
        <span className="h-1.5 w-3 bg-[#5c442b]" />
        <span className="h-1.5 w-3 bg-[#5c442b]" />
        <span className="h-1.5 w-3 bg-[#5c442b]" />
      </span>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Mini icons for breadcrumbs and pickers                               */
/* ------------------------------------------------------------------ */

export function MiniUnitIcon({
  depth,
  color,
  className = "h-4 w-5",
}: {
  depth: number | null;
  color?: SignalColorKey;
  className?: string;
}) {
  if (depth === null) return <Anchor className={className} aria-hidden="true" />;
  const fill = color ? swatchOf(color).bg : "currentColor";
  return (
    <svg viewBox="0 0 24 18" className={className} aria-hidden="true">
      {depth === 0 && (
        <>
          <rect x="5" y="4" width="5" height="4" rx="0.6" fill={fill} opacity="0.75" />
          <rect x="11" y="4" width="5" height="4" rx="0.6" fill={fill} opacity="0.75" />
          <path d="M1 9 H23 L20 16 H4 Z" fill={fill} />
        </>
      )}
      {depth === 1 && (
        <>
          <rect x="1" y="3" width="22" height="12" rx="1.2" fill={fill} />
          {[5, 9, 13, 17].map((x) => (
            <rect key={x} x={x} y="5" width="1.4" height="8" fill="rgba(0,0,0,0.3)" />
          ))}
        </>
      )}
      {depth === 2 && (
        <>
          <rect x="4" y="2" width="16" height="14" rx="1" fill={fill} />
          <path d="M6 4 L18 14 M18 4 L6 14" stroke="rgba(0,0,0,0.3)" strokeWidth="1.6" />
        </>
      )}
      {depth >= 3 && (
        <>
          <rect x="4" y="5" width="16" height="11" rx="1" fill={fill} />
          <path d="M4 5 L6 2 H18 L20 5 Z" fill={fill} opacity="0.7" />
          <rect x="10.5" y="5" width="3" height="11" fill="rgba(255,255,255,0.4)" />
        </>
      )}
    </svg>
  );
}
