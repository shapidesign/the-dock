"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { motion, useAnimate, type Variants } from "motion/react";
import { Anchor, BookOpen, Check, FileText, Image as ImageIcon, ImageOff, Layers, Link2, Pencil, Play, Quote } from "lucide-react";
import { countLabel, fileBadge, isPlayableVideoItem } from "@/lib/dock-utils";
import { useSwellRide } from "@/lib/sea";
import { isHeicLike, previewCandidates } from "@/lib/image-processing";
import {
  SIGNAL_SWATCHES,
  type CargoItem,
  type Crate,
  type DockShapeKey,
  type SignalColorKey,
  type SignalSwatch,
} from "@/lib/types";
import { CargoImg } from "@/components/cargo/CargoImg";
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
  destroying?: boolean;
}

const SINK_SPLASH = [
  { cx: 46, dx: -30, dy: -26, r: 3, d: 0.28 },
  { cx: 64, dx: 22, dy: -22, r: 2.5, d: 0.32 },
  { cx: 92, dx: -26, dy: -20, r: 2.6, d: 0.88 },
  { cx: 122, dx: 28, dy: -24, r: 2.8, d: 0.94 },
  { cx: 148, dx: -28, dy: -28, r: 3.2, d: 1.78 },
  { cx: 174, dx: 34, dy: -30, r: 3.2, d: 1.84 },
  { cx: 162, dx: -16, dy: -22, r: 2.4, d: 1.92 },
  { cx: 182, dx: 18, dy: -20, r: 2.4, d: 1.98 },
] as const;

const SINK_BUBBLES = [
  { cx: 56, cy: 136, dx: -5, lift: -32, r: 2.6, d: 0.52, dur: 0.68 },
  { cx: 74, cy: 148, dx: 6, lift: -44, r: 3.6, d: 0.72, dur: 0.76 },
  { cx: 96, cy: 154, dx: -6, lift: -50, r: 3, d: 0.95, dur: 0.78 },
  { cx: 82, cy: 160, dx: 5, lift: -56, r: 4.2, d: 1.18, dur: 0.84 },
  { cx: 118, cy: 152, dx: -7, lift: -48, r: 3.4, d: 1.4, dur: 0.8 },
  { cx: 142, cy: 158, dx: 6, lift: -54, r: 4.5, d: 1.64, dur: 0.86 },
  { cx: 164, cy: 150, dx: -5, lift: -46, r: 3.8, d: 1.88, dur: 0.82 },
  { cx: 152, cy: 164, dx: 7, lift: -60, r: 4.8, d: 2.06, dur: 0.84 },
  { cx: 132, cy: 158, dx: -6, lift: -56, r: 3.5, d: 2.22, dur: 0.74 },
  { cx: 170, cy: 154, dx: 4, lift: -50, r: 3.2, d: 2.34, dur: 0.66 },
  { cx: 146, cy: 146, dx: -4, lift: -44, r: 2.6, d: 2.46, dur: 0.54 },
] as const;

const SINK_HULL_KEYFRAMES = {
  y: [0, 4, 14, 38, 82, 126, 188],
  x: [0, -3, 2, -6, -12, -16, -20],
  rotate: [0, 2.5, -12, -35, -34, -24, -28],
};

const SINK_HULL_TRANSITION = {
  duration: 2.7,
  times: [0, 0.07, 0.17, 0.42, 0.62, 0.76, 1],
  ease: "easeInOut" as const,
};

function ShipSvgArtwork({
  sw,
  shape,
  boxes,
  sinking,
}: {
  sw: SignalSwatch;
  shape: DockShapeKey;
  boxes: string[];
  sinking: boolean;
}) {
  return (
    <>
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
              variants={sinking ? undefined : { rest: { y: 0 }, hover: { y: -1.5 - row } }}
              animate={
                sinking
                  ? { x: -18 - col * 8 - row * 10, y: 6 + row * 10, rotate: -14 - row * 10 }
                  : undefined
              }
              transition={
                sinking
                  ? { duration: 1.2, delay: 0.5 + i * 0.06, ease: EASE_OUT }
                  : { ...MOTION.settle, delay: i * 0.02 }
              }
              style={svgOrigin("50%", "100%")}
            />
          );
        })
      )}
      {/* Distress steam puffs from smokestack */}
      {sinking &&
        [0.12, 0.48, 0.92].map((d, i) => (
          <motion.circle
            key={i}
            cx={196}
            cy={12}
            r={5 + i * 1.5}
            fill="rgba(203,213,225,0.55)"
            initial={{ scale: 0.3, opacity: 0 }}
            animate={{ x: [0, 10 + i * 6], y: [0, -22 - i * 6], scale: [0.3, 1.7], opacity: [0, 0.7, 0] }}
            transition={{ duration: 0.75, delay: d, ease: EASE_OUT }}
            style={svgOrigin("50%", "50%")}
          />
        ))}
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
      {sinking && (
        <svg x="68" y="77" width="17" height="17" style={{ color: sw.ink }}>
          <DockShape shape={shape} />
        </svg>
      )}
    </>
  );
}

function ShipVisual({ sw, shape, childColors, destroying = false }: VisualProps) {
  const uid = useId().replace(/:/g, "");
  const boxes = childColors.slice(0, 6);

  if (destroying) {
    const aboveClip = `ship-above-${uid}`;
    const belowClip = `ship-below-${uid}`;
    const abyssMask = `ship-abyss-${uid}`;
    const abyssGrad = `ship-abyss-g-${uid}`;
    const drownFilter = `ship-drown-${uid}`;
    const flotsamColor = boxes[0] ?? sw.bg;

    return (
      <div className="relative w-full sm:w-[290px]">
        {/* Keeps the exact resting layout box while the absolute SVG extends down into the sea */}
        <svg viewBox="0 0 240 124" className="block w-full opacity-0" aria-hidden="true" />
        <svg
          viewBox="0 0 240 184"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 block w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <clipPath id={aboveClip}>
              <path d="M -60 -80 H 300 V 109 Q 255 105 210 109 T 120 109 T 30 109 T -60 109 Z" />
            </clipPath>
            <clipPath id={belowClip}>
              <path d="M -60 108 Q -15 112 30 108 T 120 108 T 210 108 T 300 108 V 210 H -60 Z" />
            </clipPath>
            <linearGradient id={abyssGrad} x1="0" y1="108" x2="0" y2="176" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="white" stopOpacity="0.9" />
              <stop offset="48%" stopColor="white" stopOpacity="0.52" />
              <stop offset="82%" stopColor="white" stopOpacity="0.16" />
              <stop offset="100%" stopColor="black" stopOpacity="0" />
            </linearGradient>
            <mask id={abyssMask} maskUnits="userSpaceOnUse" x="-60" y="106" width="360" height="104">
              <rect x="-60" y="106" width="360" height="104" fill={`url(#${abyssGrad})`} />
            </mask>
            {/* Deep seawater absorption on submerged ship pixels only (alpha preserved -> no box around it) */}
            <filter id={drownFilter} colorInterpolationFilters="sRGB">
              <feColorMatrix
                type="matrix"
                values="0.12 0.08 0.04 0 0.03  0.08 0.28 0.14 0 0.10  0.10 0.22 0.42 0 0.22  0 0 0 0.85 0"
              />
            </filter>
          </defs>

          {/* 1. UNDERWATER DROWNING LAYER: submerged bow/hull tinted sea-blue, sinking into the dark abyss */}
          <g clipPath={`url(#${belowClip})`} mask={`url(#${abyssMask})`}>
            <g filter={`url(#${drownFilter})`}>
              <motion.g
                animate={SINK_HULL_KEYFRAMES}
                transition={SINK_HULL_TRANSITION}
                style={svgOrigin("50%", "85%")}
              >
                <ShipSvgArtwork sw={sw} shape={shape} boxes={boxes} sinking />
              </motion.g>
            </g>
            {/* Subtle underwater light caustics / murk streaks */}
            {[122, 138, 154].map((wy, i) => (
              <motion.path
                key={wy}
                d={`M 24 ${wy} Q 72 ${wy - 3} 120 ${wy} T 216 ${wy}`}
                fill="none"
                stroke="rgba(120,186,245,0.22)"
                strokeWidth="1.5"
                initial={{ opacity: 0 }}
                animate={{ x: [0, i % 2 ? 12 : -12, 0], opacity: [0, 0.55, 0.4, 0] }}
                transition={{ duration: 2.7, times: [0, 0.2, 0.78, 1] }}
              />
            ))}
          </g>

          {/* 2. ABOVE-WATER LAYER: dry upper hull, bridge & smokestack rearing up before sliding under */}
          <g clipPath={`url(#${aboveClip})`}>
            <motion.g
              animate={SINK_HULL_KEYFRAMES}
              transition={SINK_HULL_TRANSITION}
              style={svgOrigin("50%", "85%")}
            >
              <ShipSvgArtwork sw={sw} shape={shape} boxes={boxes} sinking />
            </motion.g>
          </g>

          {/* 3. CHURNING WATERLINE, WHITEWATER BOIL, BOBBING FLOTSAM & DROWNING BUBBLES */}
          {/* Expanding concentric wake rings on the ocean surface */}
          {[0.32, 1.05, 1.85, 2.2].map((delay, i) => (
            <motion.ellipse
              key={i}
              cx={i < 2 ? 96 + i * 22 : 148}
              cy="110"
              rx="52"
              ry="4.5"
              fill="none"
              stroke="rgba(198,232,255,0.82)"
              strokeWidth="1.7"
              initial={{ scaleX: 0.22, scaleY: 0.4, opacity: 0 }}
              animate={{ scaleX: [0.22, 1.95], scaleY: [0.4, 1.5], opacity: [0, 0.85, 0] }}
              transition={{ duration: 0.95, delay, ease: EASE_OUT }}
              style={svgOrigin("50%", "50%")}
            />
          ))}

          {/* Floating cargo crate + classic red/white lifebuoy bobbing on the surface */}
          <motion.g
            initial={{ opacity: 0, y: 12 }}
            animate={{
              opacity: [0, 0.95, 0.95, 0],
              x: [0, -16, -26, -32],
              y: [12, -2, 2, 10],
              rotate: [-8, 9, -6, 12],
            }}
            transition={{ duration: 1.85, delay: 0.95, times: [0, 0.16, 0.76, 1], ease: "easeInOut" }}
            style={svgOrigin("50%", "50%")}
          >
            <rect x="64" y="103" width="22" height="10" rx="1.5" fill={flotsamColor} stroke="rgba(0,0,0,0.4)" strokeWidth="1" />
          </motion.g>
          <motion.g
            initial={{ opacity: 0, scale: 0.4, y: 10 }}
            animate={{
              opacity: [0, 1, 1, 0],
              scale: [0.4, 1, 1, 0.85],
              x: [0, 8, 14, 18],
              y: [10, -1, 2, 0],
            }}
            transition={{ duration: 1.2, delay: 1.75, times: [0, 0.2, 0.78, 1], ease: EASE_OUT }}
            style={svgOrigin("50%", "50%")}
          >
            <ellipse cx="158" cy="110" rx="6.5" ry="3.2" fill="none" stroke="#F96928" strokeWidth="2.6" />
            <ellipse cx="158" cy="110" rx="6.5" ry="3.2" fill="none" stroke="#F4F5F7" strokeWidth="2.6" strokeDasharray="3 4" />
          </motion.g>

          {/* Churning whitewater foam surging across the submerging hull */}
          {[
            { cx: 68, rx: 24, d: 0.24, dur: 1.1 },
            { cx: 112, rx: 34, d: 0.72, dur: 1.25 },
            { cx: 152, rx: 32, d: 1.48, dur: 1.05 },
          ].map((f, i) => (
            <motion.ellipse
              key={i}
              cx={f.cx}
              cy="109"
              rx={f.rx}
              ry="3.6"
              fill="rgba(220,242,255,0.78)"
              initial={{ scaleX: 0.3, opacity: 0 }}
              animate={{ scaleX: [0.3, 1.25, 0.7], opacity: [0, 0.9, 0] }}
              transition={{ duration: f.dur, delay: f.d, ease: EASE_OUT }}
              style={svgOrigin("50%", "50%")}
            />
          ))}

          {/* Foreground sloshing wave crest lapping over the sinking vessel */}
          <motion.path
            d="M -20 109 Q 0 103 20 109 T 60 109 T 100 109 T 140 109 T 180 109 T 220 109 T 260 109"
            fill="none"
            stroke="rgba(196,232,255,0.9)"
            strokeWidth="2.6"
            strokeLinecap="round"
            animate={{ x: [0, -18, 6, -10, 0], opacity: [0.45, 0.95, 0.95, 0.7, 0] }}
            transition={{ duration: 2.95, times: [0, 0.2, 0.68, 0.88, 1], ease: "easeInOut" }}
          />

          {/* Splash droplets on bow breach, cargo tumble, and final stern plunge */}
          {SINK_SPLASH.map((s, i) => (
            <motion.circle
              key={i}
              cx={s.cx}
              cy="108"
              r={s.r}
              fill="#DCF0FF"
              initial={{ x: 0, y: 0, opacity: 0 }}
              animate={{ x: [0, s.dx * 0.65, s.dx], y: [0, s.dy, 5], opacity: [0, 0.95, 0] }}
              transition={{ duration: 0.54, delay: s.d, ease: EASE_OUT }}
            />
          ))}

          {/* Rising underwater & surface air bubbles from the drowning ship */}
          {SINK_BUBBLES.map((b, i) => (
            <motion.circle
              key={i}
              cx={b.cx}
              cy={b.cy}
              r={b.r}
              fill="rgba(212,238,255,0.28)"
              stroke="rgba(224,244,255,0.9)"
              strokeWidth="1.2"
              initial={{ x: 0, y: 0, scale: 0.3, opacity: 0 }}
              animate={{
                x: [0, b.dx, -b.dx * 0.7, b.dx * 0.4],
                y: [0, b.lift * 0.5, b.lift, b.lift - 6],
                scale: [0.3, 1, 1.12, 0.2],
                opacity: [0, 0.92, 0.9, 0],
              }}
              transition={{ duration: b.dur, delay: b.d, ease: EASE_OUT }}
              style={svgOrigin("50%", "50%")}
            />
          ))}
        </svg>
      </div>
    );
  }

  return (
    <div className="relative w-full sm:w-[290px]">
      <motion.svg
        viewBox="0 0 240 118"
        className="block w-full overflow-visible"
        aria-hidden="true"
        variants={{ rest: { rotate: 0, y: 0 }, hover: { rotate: -1.6, y: -2 } }}
        transition={MOTION.settle}
        style={{ transformOrigin: "50% 92%" }}
      >
        <ShipSvgArtwork sw={sw} shape={shape} boxes={boxes} sinking={false} />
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

const SMASH_SPARKS = [
  { cx: 14, dx: -44, dy: -16, c: "#FAF675" },
  { cx: 24, dx: -30, dy: -26, c: "#F96928" },
  { cx: 18, dx: -52, dy: -4, c: "#FAF675" },
  { cx: 186, dx: 44, dy: -16, c: "#FAF675" },
  { cx: 176, dx: 30, dy: -26, c: "#F96928" },
  { cx: 182, dx: 52, dy: -4, c: "#FAF675" },
] as const;

function ContainerVisual({ sw, shape, destroying = false }: VisualProps) {
  return (
    <div className="relative w-full sm:w-[210px]" style={{ perspective: 600 }}>
      <motion.div
        className="relative"
        animate={
          destroying
            ? {
                scaleY: [1, 1.05, 0.2, 0.26, 0.15, 0.14],
                scaleX: [1, 0.96, 1.26, 1.2, 1.28, 1.3],
                skewX: [0, 0, -5, 2.5, -3.5, -3.5],
                opacity: [1, 1, 1, 1, 1, 0],
              }
            : undefined
        }
        transition={
          destroying ? { duration: 0.66, times: [0, 0.12, 0.24, 0.36, 0.8, 1], ease: EASE_OUT } : undefined
        }
        style={{ transformOrigin: "50% 96%" }}
      >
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
          animate={destroying ? { rotateY: 50, rotateZ: -7 } : undefined}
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
      </motion.div>
      {destroying && (
        <svg viewBox="0 0 200 96" className="pointer-events-none absolute inset-0 block w-full overflow-visible" aria-hidden="true">
          {/* Heavy harbor press weight + twin rams slamming the container flat */}
          <motion.g
            initial={{ y: -56, opacity: 0 }}
            animate={{ y: [-56, 62, 57, 65, 54], opacity: [0, 1, 1, 1, 0] }}
            transition={{ duration: 0.64, times: [0, 0.22, 0.34, 0.76, 1], ease: EASE_OUT }}
          >
            <rect x="66" y="-44" width="8" height="46" fill="#2A303C" />
            <rect x="126" y="-44" width="8" height="46" fill="#2A303C" />
            <rect x="4" y="0" width="192" height="16" rx="2.5" fill="#222836" stroke="rgba(255,255,255,0.2)" strokeWidth="1.2" />
            <rect x="8" y="11" width="184" height="3.5" rx="1" fill="#F96928" />
          </motion.g>
          {/* Deck dust clouds & flying rivets/sparks */}
          {[-1, 1].map((dir) => (
            <motion.ellipse
              key={dir}
              cx={dir < 0 ? 22 : 178}
              cy="89"
              rx="20"
              ry="9"
              fill="rgba(207,203,196,0.68)"
              initial={{ x: 0, scale: 0.3, opacity: 0 }}
              animate={{ x: dir * 44, scale: [0.3, 1.8], opacity: [0, 0.9, 0] }}
              transition={{ duration: 0.48, delay: 0.12, ease: EASE_OUT }}
              style={svgOrigin("50%", "50%")}
            />
          ))}
          {SMASH_SPARKS.map((s, i) => (
            <motion.circle
              key={i}
              cx={s.cx}
              cy="88"
              r="2.5"
              fill={s.c}
              initial={{ x: 0, y: 0, opacity: 0 }}
              animate={{ x: [0, s.dx * 0.7, s.dx], y: [0, s.dy, 4], opacity: [0, 1, 0] }}
              transition={{ duration: 0.4, delay: 0.12 + (i % 3) * 0.02, ease: EASE_OUT }}
            />
          ))}
        </svg>
      )}
    </div>
  );
}

const CRATE_SHARDS = [
  { x: 2, y: 6, w: 116, h: 14, dx: 8, dy: -66, rot: 24 },
  { x: 6, y: 24, w: 52, h: 18, dx: -62, dy: -34, rot: -46 },
  { x: 62, y: 24, w: 52, h: 18, dx: 66, dy: -28, rot: 42 },
  { x: 6, y: 54, w: 50, h: 18, dx: -68, dy: 8, rot: -72 },
  { x: 64, y: 54, w: 50, h: 18, dx: 70, dy: 12, rot: 66 },
  { x: 28, y: 38, w: 64, h: 7, dx: -38, dy: -54, rot: -138 },
  { x: 28, y: 74, w: 64, h: 7, dx: 40, dy: 38, rot: 142 },
] as const;

function CrateVisual({ sw, shape, destroying = false }: VisualProps) {
  return (
    <div className="relative w-full sm:w-[138px]">
      <motion.div
        className="relative"
        animate={
          destroying
            ? { scale: [1, 1.14, 1.16], rotate: [0, -3, 3.5], opacity: [1, 1, 0] }
            : undefined
        }
        transition={destroying ? { duration: 0.12, times: [0, 0.82, 1] } : undefined}
        style={{ transformOrigin: "50% 58%" }}
      >
        <svg viewBox="0 0 120 112" className="block w-full overflow-visible" aria-hidden="true">
          <motion.g
            variants={{ rest: { y: 0 }, hover: { y: -6 } }}
            transition={MOTION.settle}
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
      </motion.div>
      {destroying && (
        <>
          <svg viewBox="0 0 120 112" className="pointer-events-none absolute inset-0 block w-full overflow-visible" aria-hidden="true">
            {/* Shockwave ring */}
            <motion.circle
              cx="60"
              cy="60"
              r="32"
              fill="none"
              stroke="#FAF675"
              strokeWidth="3"
              initial={{ scale: 0.25, opacity: 0 }}
              animate={{ scale: [0.25, 1.9], opacity: [0, 0.95, 0] }}
              transition={{ duration: 0.34, delay: 0.09, ease: EASE_OUT }}
              style={svgOrigin("50%", "50%")}
            />
            {/* Core starburst fireball */}
            <motion.g
              initial={{ scale: 0.2, opacity: 0 }}
              animate={{ scale: [0.2, 1.45, 0.35], opacity: [0, 1, 0], rotate: [0, 18] }}
              transition={{ duration: 0.28, delay: 0.09, ease: EASE_OUT }}
              style={svgOrigin("50%", "50%")}
            >
              <polygon
                points="60,14 70,40 98,30 82,56 106,74 76,76 84,102 60,84 36,102 44,76 14,74 38,56 22,30 50,40"
                fill="#F96928"
              />
              <polygon
                points="60,28 67,46 86,40 75,57 90,69 70,70 74,88 60,76 46,88 50,70 30,69 45,57 34,40 53,46"
                fill="#FAF675"
              />
            </motion.g>
            {/* Smoke puffs */}
            {[
              { cx: 42, cy: 52, dx: -26, dy: -24, r: 16 },
              { cx: 78, cy: 52, dx: 26, dy: -22, r: 15 },
              { cx: 60, cy: 68, dx: 2, dy: -32, r: 18 },
            ].map((p, i) => (
              <motion.circle
                key={i}
                cx={p.cx}
                cy={p.cy}
                r={p.r}
                fill="rgba(207,203,196,0.48)"
                initial={{ scale: 0.3, opacity: 0 }}
                animate={{ x: p.dx, y: p.dy, scale: [0.3, 1.55], opacity: [0, 0.65, 0] }}
                transition={{ duration: 0.52, delay: 0.12 + i * 0.03, ease: EASE_OUT }}
                style={svgOrigin("50%", "50%")}
              />
            ))}
            {/* Flying wooden lid, planks & cross-braces */}
            {CRATE_SHARDS.map((s, i) => (
              <motion.rect
                key={i}
                x={s.x}
                y={s.y}
                width={s.w}
                height={s.h}
                rx="2"
                fill={sw.bg}
                stroke="rgba(0,0,0,0.32)"
                strokeWidth="2"
                initial={{ x: 0, y: 0, rotate: 0, opacity: 0 }}
                animate={{
                  x: [0, s.dx * 0.72, s.dx],
                  y: [0, s.dy, s.dy + 18],
                  rotate: [0, s.rot],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{ duration: 0.58, times: [0, 0.06, 0.72, 1], delay: 0.09, ease: EASE_OUT }}
                style={svgOrigin("50%", "50%")}
              />
            ))}
          </svg>
          {/* Tumbling stencil plate */}
          <motion.span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[58%] flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-lg border border-black/25"
            style={{ backgroundColor: sw.bg, color: sw.shapeInk }}
            initial={{ scale: 1, opacity: 0 }}
            animate={{
              x: [0, -12, -20],
              y: [0, -26, 16],
              rotate: [0, -28],
              scale: [1, 1.16, 0.65],
              opacity: [0, 1, 1, 0],
            }}
            transition={{ duration: 0.56, times: [0, 0.06, 0.7, 1], delay: 0.09, ease: EASE_OUT }}
          >
            <DockShape shape={shape} className="h-6 w-6" />
          </motion.span>
        </>
      )}
    </div>
  );
}

const RIP_SCRAPS = [
  { x: 52, y: 40, dx: -24, dy: -16, rot: -96, fill: "rgba(255,255,255,0.82)" },
  { x: 56, y: 48, dx: 26, dy: -12, rot: 108, fill: "#D9BC8C" },
  { x: 53, y: 68, dx: -20, dy: 20, rot: -118, fill: "#D9BC8C" },
  { x: 57, y: 76, dx: 22, dy: 22, rot: 92, fill: "rgba(255,255,255,0.82)" },
] as const;

function PackageVisual({ sw, shape, destroying = false }: VisualProps) {
  if (destroying) {
    return (
      <div className="relative w-full sm:w-[124px]">
        {/* Left torn half (keeps intrinsic layout height) */}
        <motion.div
          className="relative"
          animate={{
            x: [0, -2.5, 2, -36],
            y: [0, 0, -2, 14],
            rotate: [0, -2.5, 1, -23],
            opacity: [1, 1, 1, 0],
          }}
          transition={{ duration: 0.6, times: [0, 0.09, 0.17, 1], ease: EASE_OUT }}
          style={{ transformOrigin: "30% 75%" }}
        >
          <svg viewBox="0 0 110 100" className="block w-full overflow-visible" aria-hidden="true">
            <motion.path
              d="M8 30 L4 16 L54 16 L54 30 Z"
              fill={sw.bg}
              animate={{ rotate: [0, -30] }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
              style={svgOrigin("100%", "100%")}
            />
            <path d="M8 16 L54 16 L54 30 L8 30 Z" fill="rgba(0,0,0,0.18)" />
            {/* Exposed kraft inner fibers along the jagged tear */}
            <path d="M55 30 H58 L53 41 L62 52 L52 64 L63 75 L54 86 L59 96 H55 Z" fill="#D9BC8C" />
            <path d="M8 30 H55 L50 41 L59 52 L49 64 L60 75 L51 86 L56 96 H8 Z" fill={sw.bg} />
            <path d="M47 30 H55 L50 41 L56 52 L49 64 L56 75 L51 86 L55 96 H47 Z" fill="rgba(255,255,255,0.28)" />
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
        </motion.div>
        {/* Right torn half */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          animate={{
            x: [0, 2.5, -2, 36],
            y: [0, 0, -2, 14],
            rotate: [0, 2.5, -1, 23],
            opacity: [1, 1, 1, 0],
          }}
          transition={{ duration: 0.6, times: [0, 0.09, 0.17, 1], ease: EASE_OUT }}
          style={{ transformOrigin: "70% 75%" }}
        >
          <svg viewBox="0 0 110 100" className="block w-full overflow-visible">
            <motion.path
              d="M56 30 L56 16 L106 16 L102 30 Z"
              fill={sw.bg}
              animate={{ rotate: [0, 30] }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
              style={svgOrigin("0%", "100%")}
            />
            <path d="M56 16 L102 16 L102 30 L56 30 Z" fill="rgba(0,0,0,0.18)" />
            <path d="M52 30 H55 L50 41 L59 52 L49 64 L60 75 L51 86 L56 96 H53 L48 86 L57 75 L46 64 L56 52 L47 41 Z" fill="#D9BC8C" />
            <path d="M55 30 H102 V96 H56 L51 86 L60 75 L49 64 L59 52 L50 41 Z" fill={sw.bg} />
            <path d="M55 30 H63 V96 H56 L51 86 L60 75 L53 64 L59 52 L52 41 Z" fill="rgba(255,255,255,0.28)" />
          </svg>
        </motion.div>
        {/* Center tape snap + fluttering cardboard/tape scraps */}
        <svg viewBox="0 0 110 100" className="pointer-events-none absolute inset-0 block w-full overflow-visible" aria-hidden="true">
          <motion.path
            d="M55 24 L50 41 L59 52 L49 64 L60 75 L51 86 L56 98"
            fill="none"
            stroke="#FFF8E7"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 1 }}
            animate={{ pathLength: [0, 1, 1], opacity: [1, 1, 0] }}
            transition={{ duration: 0.24, times: [0, 0.65, 1], ease: EASE_OUT }}
          />
          {RIP_SCRAPS.map((s, i) => (
            <motion.rect
              key={i}
              x={s.x}
              y={s.y}
              width="7"
              height="4.5"
              rx="1"
              fill={s.fill}
              initial={{ x: 0, y: 0, rotate: 0, opacity: 0 }}
              animate={{
                x: [0, s.dx],
                y: [0, s.dy],
                rotate: [0, s.rot],
                opacity: [0, 1, 0],
              }}
              transition={{ duration: 0.46, delay: 0.11 + i * 0.02, ease: EASE_OUT }}
              style={svgOrigin("50%", "50%")}
            />
          ))}
        </svg>
      </div>
    );
  }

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

function MooringLine({ delay = 0 }: { delay?: number }) {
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
        transition={{ duration: 2.4, times: [0.6, 0.8, 1], ease: EASE_OUT, delay }}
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
  destroying?: boolean;
  gulpKey?: number;
  /** Seconds an arriving ship waits offshore (e.g. while its pier is built) */
  sailDelay?: number;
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
  destroying = false,
  gulpKey = 0,
  sailDelay = 0,
  onOpen,
  onEdit,
  onDropCargo,
}: CargoUnitProps) {
  const [over, setOver] = useState(false);
  const [scope, animate] = useAnimate();
  const hull = useRef<HTMLDivElement>(null);
  const sw = swatchOf(crate.color);
  const Visual = VISUALS[Math.min(depth, 3)];
  const isShip = depth === 0;

  useSwellRide(hull, { enabled: isShip && !destroying });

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
      className={`group/unit relative w-full min-w-0 sm:w-auto ${destroying ? "pointer-events-none select-none" : ""}`}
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
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.14 } }}
      transition={arriving ? (isShip ? { ...MOTION.sail, delay: sailDelay } : MOTION.bounce) : MOTION.settle}
    >
      {arriving && !isShip && <CraneCable />}
      {arriving && isShip && <MooringLine delay={sailDelay} />}
      <motion.button
        type="button"
        disabled={destroying}
        aria-busy={destroying || undefined}
        layoutId={`unit-${crate.id}`}
        transition={MOTION.layout}
        onClick={destroying ? undefined : onOpen}
        initial="rest"
        animate={!destroying && over ? "hover" : "rest"}
        whileHover={destroying ? undefined : "hover"}
        whileTap={destroying ? undefined : { scale: 0.97 }}
        onDragOver={(e) => {
          if (destroying || !e.dataTransfer.types.includes(CARGO_MIME)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          if (!over) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          if (destroying) return;
          const id = e.dataTransfer.getData(CARGO_MIME);
          setOver(false);
          if (!id) return;
          e.preventDefault();
          e.stopPropagation();
          onDropCargo(id, e.currentTarget);
        }}
        aria-label={`${crate.name}, ${countLabel(count, "פריט", "פריטים")}`}
        className="group flex w-full min-w-0 flex-col items-center gap-1.5 rounded-2xl p-1 outline-offset-4 cursor-pointer disabled:cursor-default sm:w-auto sm:gap-2 sm:p-2"
      >
        <div ref={scope} className={over && !destroying ? "drop-glow" : undefined}>
          <div ref={hull} style={{ transformOrigin: "50% 90%" }}>
            <motion.div
              animate={arriving && isShip && !destroying ? { rotate: [0, -2.4, 1.3, -0.4, 0] } : undefined}
              transition={{ delay: 1.45 + sailDelay, duration: 1.1, ease: EASE_OUT }}
              style={{ transformOrigin: "50% 90%" }}
            >
              <Visual sw={sw} shape={crate.shape} childColors={childColors} destroying={destroying} />
            </motion.div>
          </div>
        </div>
        <motion.span
          animate={destroying ? { opacity: 0, y: isShip ? 6 : 4, scale: 0.94 } : { opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: isShip ? 0.22 : 0.28, delay: destroying ? (isShip ? 0.04 : 0.12) : 0 }}
          className="flex max-w-full items-start justify-center gap-1.5 sm:max-w-[180px]"
        >
          <span className="min-w-0 break-words [overflow-wrap:anywhere] text-center text-sm font-bold leading-snug text-[var(--harbor-ink)]">
            <bdi>{crate.name}</bdi>
          </span>
          <CountPill value={count} sw={sw} />
        </motion.span>
      </motion.button>
      {onEdit && !destroying && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEdit();
          }}
          aria-label={`ערוך ${crate.name}`}
          title={`ערוך ${crate.name}`}
          className="hit-44 absolute top-2 start-2 z-10 flex size-7 items-center justify-center rounded-full border border-white/15 bg-[#090A0C]/80 text-[var(--harbor-ink-secondary)] opacity-0 transition hover:bg-[#090A0C] hover:text-[var(--harbor-ink)] group-hover/unit:opacity-100 focus-visible:opacity-100 pointer-coarse:hidden cursor-pointer"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}
      {arriving && !isShip && !destroying && <DustPuff />}
    </motion.div>
  );
}

export function CountPill({ value, sw }: { value: number; sw: SignalSwatch }) {
  return (
    <span
      className="relative inline-flex h-5 min-w-5 shrink-0 items-center justify-center overflow-hidden rounded-full px-1.5 font-mono text-[11px] font-semibold tabular-nums"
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
      className="relative w-full cursor-default"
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
      <span className="max-w-[54vw] break-words [overflow-wrap:anywhere] py-1 text-xs font-bold leading-snug text-[var(--harbor-ink)] sm:max-w-[260px]">
        <bdi>{name}</bdi>
      </span>
      {onEdit && <Pencil className="h-3 w-3 shrink-0 text-[var(--harbor-ink-secondary)]" />}
    </>
  );
  const cls = `inline-flex min-h-8 items-center gap-2 rounded-lg border-2 bg-[#0E1219] px-2 shadow-sm ${className}`;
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
      <div className="absolute -top-1 start-4 z-20">
        <UnitNameplate sw={sw} shape={shape} name={name} onEdit={onEdit} />
      </div>
      <motion.div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 z-10 h-6 rounded-md"
        style={{ backgroundColor: sw.bg, boxShadow: "inset 0 -4px 0 rgba(0,0,0,0.25)" }}
        variants={{
          closed: { y: 12, transition: MOTION.close },
          open: { y: 0, transition: { ...MOTION.bounce, delay: 0.08 } },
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

/** What a parcel shows when it has no picture, or its picture can't be loaded. */
function parcelPlaceholder(item: CargoItem) {
  if (item.kind === "file") return <DocumentSheet item={item} />;
  if (item.kind === "image" && !item.thumbUrl && isHeicLike({ type: item.mimeType, name: item.fileName })) {
    return (
      <span className="flex aspect-square items-end bg-[#141820] p-2">
        <span className="rounded bg-white/10 px-1.5 py-0.5 text-xs font-bold tracking-wide text-white/70">
          HEIC
        </span>
      </span>
    );
  }
  const bg = item.dominantColors?.[0] ?? "#F96928";
  if (item.kind === "quote") {
    return (
      <div className="flex aspect-square flex-col justify-between p-3" style={{ backgroundColor: bg, color: "#0B0C0E" }}>
        <Quote className="h-6 w-6" />
        <p className="line-clamp-3 text-xs font-semibold leading-snug">
          <bdi>{item.quoteText || item.title}</bdi>
        </p>
      </div>
    );
  }
  const Icon = item.kind === "book" ? BookOpen : item.kind === "image" ? ImageOff : isPlayableVideoItem(item) ? Play : Link2;
  return (
    <div className="flex aspect-square items-center justify-center" style={{ backgroundColor: bg, color: "#0B0C0E" }}>
      <Icon className="h-10 w-10" />
    </div>
  );
}

function parcelVisual(item: CargoItem) {
  const srcs = previewCandidates(item);
  if (srcs.length === 0) return parcelPlaceholder(item);
  const isVideo = isPlayableVideoItem(item);
  const ratio =
    item.width && item.height ? Math.min(1.5, Math.max(0.66, item.height / item.width)) : item.kind === "book" ? 1.45 : 1;
  const extraCount = item.extraImages?.length ?? 0;
  return (
    <span className="relative block">
      <CargoImg
        srcs={srcs}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="block w-full object-cover"
        style={{ aspectRatio: `1 / ${ratio}` }}
        fallback={parcelPlaceholder(item)}
      />
      {isVideo && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/20 backdrop-blur-sm">
            <Play className="h-4 w-4 translate-x-px fill-current" />
          </span>
        </span>
      )}
      {extraCount > 0 && (
        <span
          aria-label={`${extraCount + 1} תמונות`}
          className="pointer-events-none absolute bottom-1.5 end-1.5 inline-flex items-center gap-1 rounded-full bg-black/75 px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums text-white backdrop-blur-sm"
        >
          <Layers className="h-2.5 w-2.5" />
          <span>{extraCount + 1}</span>
        </span>
      )}
    </span>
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
        <span className="line-clamp-3 block text-xs font-bold leading-snug text-[#14161A]">
          <bdi>{item.title}</bdi>
        </span>
        {item.textExcerpt ? (
          <span dir="auto" className="line-clamp-4 block whitespace-pre-line text-xs leading-[1.35] text-black/70">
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
        className="absolute bottom-2 start-2 rounded-[4px] px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-[#0B0C0E]"
        style={{ backgroundColor: color }}
      >
        {ext}
      </span>
    </span>
  );
}

const KIND_NAME: Record<CargoItem["kind"], string> = {
  image: "תמונה",
  quote: "ציטוט",
  book: "ספר",
  link: "קישור",
  file: "קובץ",
};

function hostOf(url: string | null | undefined) {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/** What the card says under the picture: kind, title and one line of context. */
export function parcelCaption(item: CargoItem) {
  const isVideo = isPlayableVideoItem(item);
  const kindName = isVideo ? "וידאו" : KIND_NAME[item.kind];
  const Icon =
    item.kind === "book"
      ? BookOpen
      : item.kind === "quote"
        ? Quote
        : item.kind === "file"
          ? FileText
          : isVideo
            ? Play
            : item.kind === "link"
              ? Link2
              : ImageIcon;
  const meta =
    item.kind === "link"
      ? item.linkMeta?.siteName || hostOf(item.sourceUrl)
      : item.kind === "book"
        ? item.bookMeta?.author || item.creatorNames[0] || null
        : item.kind === "file"
          ? fileBadge(item).ext.toUpperCase()
          : item.creatorNames[0] || null;
  return { kindName, Icon, meta };
}

export function Parcel({
  item,
  isNew = false,
  selected,
  onOpen,
  onDragCargo,
}: {
  item: CargoItem;
  isNew?: boolean;
  /** Defined only while multi-select is on */
  selected?: boolean;
  onOpen: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onDragCargo?: (item: CargoItem, el: HTMLElement) => void;
}) {
  const caption = parcelCaption(item);
  return (
    <div
      data-dock-surface
      data-parcel
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(CARGO_MIME, item.id);
        e.dataTransfer.effectAllowed = "move";
        onDragCargo?.(item, e.currentTarget);
      }}
      className="group/parcel relative w-full"
    >
      <motion.button
        type="button"
        onClick={onOpen}
        onMouseDown={(e) => e.shiftKey && e.preventDefault()}
        aria-label={`${caption.kindName}: ${item.title}${caption.meta ? `, ${caption.meta}` : ""}`}
        aria-pressed={selected}
        initial={isNew ? { y: -70, opacity: 0, rotate: -4 } : { opacity: 0, y: 8 }}
        animate={{ y: 0, opacity: 1, rotate: 0 }}
        exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.18 } }}
        transition={isNew ? { ...MOTION.bounce, delay: PARCEL_LAND_DELAY } : MOTION.settle}
        whileHover={{ y: -5 }}
        whileTap={{ scale: 0.96 }}
        className="group block w-full cursor-grab active:cursor-grabbing"
      >
        <div
          className={`relative overflow-hidden rounded-[10px] bg-[#1b202b] shadow-[0_10px_18px_-10px_rgba(0,0,0,0.9)] transition-shadow group-hover:shadow-[0_18px_26px_-12px_rgba(0,0,0,0.95)] ${
            selected ? "ring-[3px] ring-[var(--signal-buoy)]" : "ring-1 ring-white/10"
          }`}
        >
          {parcelVisual(item)}
          {item.kind === "image" && !isPlayableVideoItem(item) ? (
            // Pictures speak for themselves; the title appears on hover and keyboard focus
            <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/55 to-transparent px-2.5 pb-2 pt-6 text-start opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100">
              <span className="block break-words [overflow-wrap:anywhere] text-xs font-semibold leading-snug text-white">
                <bdi>{item.title}</bdi>
              </span>
              {caption.meta && (
                <span className="mt-0.5 block break-words [overflow-wrap:anywhere] text-xs text-white/75">
                  <bdi>{caption.meta}</bdi>
                </span>
              )}
            </span>
          ) : (
            <span className="block border-t border-white/[0.06] bg-[#1b202b] px-2.5 py-2 text-start">
              <span className="flex items-start gap-1.5 text-xs font-medium text-[var(--harbor-ink-muted)]">
                <caption.Icon className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                  {caption.kindName}
                  {caption.meta && (
                    <>
                      {" · "}
                      <bdi>{caption.meta}</bdi>
                    </>
                  )}
                </span>
              </span>
              <span className="mt-1 block break-words [overflow-wrap:anywhere] text-[13px] font-semibold leading-snug text-[var(--harbor-ink)]">
                <bdi>{item.title}</bdi>
              </span>
            </span>
          )}
        </div>
        <Pallet />
      </motion.button>
      {selected !== undefined && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-1.5 start-1.5 z-10 flex h-6 w-6 items-center justify-center rounded-full border-2 ${
            selected ? "border-[var(--signal-buoy)] bg-[var(--signal-buoy)] text-[#090A0C]" : "border-white/70 bg-[#090A0C]/70"
          }`}
        >
          {selected && <Check className="h-3.5 w-3.5 stroke-[3]" />}
        </span>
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
