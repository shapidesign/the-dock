"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  createAmbientTrucks,
  enqueueArrivalTruck,
  stepTruckTraffic,
  type TruckBody,
} from "@/lib/dock-utils";
import { EASE_OUT, FORKLIFT_SECONDS } from "./motion";

/* ------------------------------------------------------------------ */
/* Vehicles                                                            */
/* ------------------------------------------------------------------ */

const WHEEL_X = [14, 28, 112, 126, 144] as const;

function Semitrailer({
  container,
  thumb,
  className = "h-12 w-40",
}: {
  container: string;
  thumb?: string | null;
  className?: string;
}) {
  const clipId = useId();
  return (
    <svg viewBox="0 0 164 52" className={className} aria-hidden="true">
      {/* Rear red brake-light halo (toggled via data-brake opacity) */}
      <g data-brake style={{ opacity: 0, transition: "opacity 90ms linear" }}>
        <circle cx="159" cy="39" r="6.5" fill="rgba(240,68,56,0.38)" />
        <rect x="155" y="35.5" width="4" height="6.5" rx="1.2" fill="#F04438" />
      </g>
      {/* Container on trailer */}
      <rect x="40" y="6" width="116" height="32" rx="2" fill={container} />
      {[52, 64, 76, 88, 100, 112, 124, 136].map((x) => (
        <rect key={x} x={x} y="9" width="2" height="26" fill="rgba(0,0,0,0.14)" />
      ))}
      {thumb && (
        <>
          <defs>
            <clipPath id={clipId}>
              <rect x="80" y="11" width="36" height="22" rx="2" />
            </clipPath>
          </defs>
          <image
            href={thumb}
            x="80"
            y="11"
            width="36"
            height="22"
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
          />
        </>
      )}
      {/* Chassis */}
      <rect x="34" y="38" width="124" height="4" rx="1" fill="#2A303C" />
      {/* Tail lamp housing when not braking */}
      <rect x="156" y="37" width="2.5" height="4" rx="0.8" fill="#7A271A" />
      {/* Cab */}
      <path d="M4 22 Q4 14 12 14 H30 L36 24 V42 H4 Z" fill="#EEF0F3" />
      <path d="M14 18 H28 L32 25 H14 Z" fill="#0B0E14" />
      <rect x="4" y="36" width="32" height="3" fill="rgba(0,0,0,0.2)" />
      {/* Front headlamp */}
      <rect x="3.5" y="32" width="2.5" height="3.5" rx="0.8" fill="#FAF675" />
      {WHEEL_X.map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="44" r="6" fill="#0B0E14" />
          <g data-wheel style={{ transformOrigin: `${cx}px 44px` }}>
            <circle cx={cx} cy="44" r="2.6" fill="#6b7280" />
            <line x1={cx - 3.6} y1="44" x2={cx + 3.6} y2="44" stroke="#1f2430" strokeWidth="1.2" />
            <line x1={cx} y1="40.4" x2={cx} y2="47.6" stroke="#1f2430" strokeWidth="1.2" />
          </g>
        </g>
      ))}
    </svg>
  );
}

export function Forklift({ className = "h-9 w-11", load }: { className?: string; load?: string }) {
  return (
    <svg viewBox="0 0 56 44" className={className} aria-hidden="true">
      <rect x="40" y="4" width="3" height="32" rx="1" fill="#2A303C" />
      <rect x="40" y="33" width="15" height="3" rx="1" fill="#2A303C" />
      {load && <rect x="42" y="19" width="13" height="13" rx="1.5" fill={load} />}
      <path d="M8 16 H26 L33 26 V38 H6 V24 Q6 18 8 16 Z" fill="#DBFA38" />
      <path d="M12 6 H26 V16 H12 Z" fill="none" stroke="#2A303C" strokeWidth="2.2" />
      <rect x="2" y="26" width="6" height="10" rx="1.5" fill="#2A303C" />
      <circle cx="13" cy="38" r="5" fill="#0B0E14" />
      <circle cx="30" cy="38" r="5" fill="#0B0E14" />
      <circle cx="13" cy="38" r="1.8" fill="#6b7280" />
      <circle cx="30" cy="38" r="1.8" fill="#6b7280" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Water: dark trochoidal ocean swells, shaded troughs & foam crests   */
/* ------------------------------------------------------------------ */

type CubicSeg = [number, number, number, number, number, number];
type CapSeg = [number, number, number, number, number, number];

function buildSwath(segs: CubicSeg[]): string {
  const startY = segs[segs.length - 1][5];
  const half = (ox: number) =>
    segs
      .map(([x1, y1, x2, y2, x, y]) => `C${x1 + ox} ${y1} ${x2 + ox} ${y2} ${x + ox} ${y}`)
      .join(" ");
  return `M0 ${startY} ${half(0)} ${half(800)}`;
}

function buildCaps(caps: CapSeg[]): string {
  const half = (ox: number) =>
    caps
      .map(([x1, y1, qx, qy, x2, y2]) => `M${x1 + ox} ${y1} Q${qx + ox} ${qy} ${x2 + ox} ${y2}`)
      .join(" ");
  return `${half(0)} ${half(800)}`;
}

const SWELL_A = buildSwath([
  [30, 48, 52, 16, 68, 16],
  [84, 16, 108, 50, 142, 50],
  [176, 50, 198, 9, 216, 9],
  [234, 9, 258, 53, 294, 53],
  [324, 53, 344, 22, 360, 22],
  [376, 22, 398, 49, 430, 49],
  [464, 49, 488, 11, 506, 11],
  [524, 11, 550, 54, 588, 54],
  [620, 54, 640, 18, 656, 18],
  [672, 18, 696, 50, 728, 50],
  [750, 50, 764, 21, 778, 21],
  [790, 21, 794, 48, 800, 48],
]);

const CAPS_A = buildCaps([
  [54, 21, 68, 15, 82, 21],
  [199, 15, 216, 8, 233, 15],
  [489, 17, 506, 10, 523, 17],
  [641, 24, 656, 17, 671, 24],
]);

const SWELL_B = buildSwath([
  [38, 51, 74, 13, 96, 13],
  [118, 13, 154, 54, 202, 54],
  [238, 54, 266, 20, 286, 20],
  [306, 20, 336, 49, 376, 49],
  [418, 49, 454, 8, 478, 8],
  [502, 8, 540, 55, 592, 55],
  [628, 55, 654, 17, 674, 17],
  [694, 17, 724, 52, 756, 52],
  [772, 52, 782, 26, 790, 26],
  [795, 26, 797, 51, 800, 51],
]);

const CAPS_B = buildCaps([
  [79, 19, 96, 12, 113, 19],
  [271, 25, 286, 19, 301, 25],
  [459, 14, 478, 7, 497, 14],
  [658, 23, 674, 16, 690, 23],
]);

function buildTroughRipples(offsetX: number): string {
  const ripples: Array<[number, number, number]> = [
    [118, 64, 48],
    [258, 69, 58],
    [394, 62, 44],
    [548, 70, 62],
    [702, 64, 46],
  ];
  return ripples
    .map(
      ([x, y, w]) =>
        `M${x + offsetX} ${y} Q${x + offsetX + w * 0.28} ${y - 7} ${x + offsetX + w * 0.52} ${y} T${x + offsetX + w} ${y}`
    )
    .join(" ");
}

const SWELL_RIPPLES = `${buildTroughRipples(0)} ${buildTroughRipples(800)}`;

const OCEAN_SWELLS = [
  { top: "9%", height: 62, width: "260%", variant: "a", dur: "38s", rev: false, bodyTop: "rgba(22, 62, 104, 0.50)", bodyMid: "rgba(9, 27, 48, 0.34)", ridge: "rgba(130, 194, 255, 0.25)", foam: 0.30, strokeW: 1.4 },
  { top: "19%", height: 74, width: "240%", variant: "b", dur: "29s", rev: true, bodyTop: "rgba(26, 70, 116, 0.56)", bodyMid: "rgba(8, 24, 44, 0.40)", ridge: "rgba(142, 202, 255, 0.30)", foam: 0.36, strokeW: 1.5 },
  { top: "30%", height: 88, width: "225%", variant: "a", dur: "43s", rev: false, bodyTop: "rgba(20, 58, 98, 0.58)", bodyMid: "rgba(7, 22, 40, 0.44)", ridge: "rgba(134, 196, 255, 0.30)", foam: 0.36, strokeW: 1.65 },
  { top: "43%", height: 102, width: "215%", variant: "b", dur: "32s", rev: true, bodyTop: "rgba(24, 66, 110, 0.62)", bodyMid: "rgba(6, 20, 38, 0.48)", ridge: "rgba(150, 208, 255, 0.34)", foam: 0.42, strokeW: 1.8 },
  { top: "57%", height: 116, width: "205%", variant: "a", dur: "47s", rev: false, bodyTop: "rgba(18, 52, 90, 0.65)", bodyMid: "rgba(5, 17, 33, 0.52)", ridge: "rgba(138, 198, 255, 0.32)", foam: 0.38, strokeW: 1.9 },
  { top: "71%", height: 130, width: "200%", variant: "b", dur: "35s", rev: true, bodyTop: "rgba(22, 60, 102, 0.68)", bodyMid: "rgba(5, 15, 30, 0.56)", ridge: "rgba(156, 212, 255, 0.36)", foam: 0.44, strokeW: 2.0 },
  { top: "85%", height: 142, width: "200%", variant: "a", dur: "41s", rev: false, bodyTop: "rgba(16, 46, 82, 0.72)", bodyMid: "rgba(4, 12, 24, 0.62)", ridge: "rgba(144, 204, 255, 0.34)", foam: 0.40, strokeW: 2.1 },
] as const;

export function HarborWater() {
  useEffect(() => {
    const sync = () =>
      document.documentElement.classList.toggle("scene-paused", document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[linear-gradient(180deg,#071526_0%,#08192e_26%,#061324_62%,#040b16_100%)]"
    >
      {/* Moonlit water-surface sheen */}
      <div className="absolute inset-x-0 top-[12%] h-[48%] bg-[radial-gradient(62%_52%_at_50%_8%,rgba(56,128,204,0.22),transparent_76%)]" />

      {/* Layered trochoidal ocean swells with perspective scale & seamless vertical fade */}
      {OCEAN_SWELLS.map((w, i) => {
        const gradId = `harbor-swell-${i}`;
        const crestPath = w.variant === "a" ? SWELL_A : SWELL_B;
        const capsPath = w.variant === "a" ? CAPS_A : CAPS_B;
        return (
          <svg
            key={i}
            viewBox="0 0 1600 110"
            preserveAspectRatio="none"
            className={`${w.rev ? "wave-layer-reverse" : "wave-layer"} absolute`}
            style={{
              top: w.top,
              width: w.width,
              height: `${w.height}px`,
              animationDuration: w.dur,
              animationDelay: `${-i * 6.1}s`,
            }}
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={w.bodyTop} />
                <stop offset="52%" stopColor={w.bodyMid} />
                <stop offset="100%" stopColor="rgba(4, 11, 22, 0)" />
              </linearGradient>
            </defs>
            <path d={`${crestPath} L1600 110 L0 110 Z`} fill={`url(#${gradId})`} />
            <path
              d={crestPath}
              fill="none"
              stroke={w.ridge}
              strokeWidth={w.strokeW}
              strokeLinecap="round"
            />
            <path
              d={capsPath}
              fill="none"
              stroke={`rgba(210, 236, 255, ${w.foam})`}
              strokeWidth={w.strokeW + 0.5}
              strokeLinecap="round"
            />
            <path
              d={SWELL_RIPPLES}
              fill="none"
              stroke="rgba(148, 204, 255, 0.19)"
              strokeWidth="1.25"
              strokeLinecap="round"
            />
          </svg>
        );
      })}

      {/* Moonlit specular glints dancing across wave crests */}
      {[9, 23, 38, 52, 67, 81, 92].map((left, i) => (
        <span
          key={left}
          className="glint absolute h-[1.5px] w-12 rounded-full bg-[#b4daff]"
          style={{
            left: `${left}%`,
            top: `${18 + ((i * 12) % 68)}%`,
            animationDelay: `${i * 0.95}s`,
          }}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Skyline band: sky, gantry crane, two-lane physics road              */
/* ------------------------------------------------------------------ */

export interface TruckArrival {
  key: string;
  color: string;
  thumb?: string | null;
}

type TruckNodes = {
  root: HTMLDivElement;
  chassis: HTMLElement | null;
  brake: SVGElement | null;
  forklift: HTMLElement | null;
  pitch: string;
  braking: boolean;
};

function bindTruck(el: HTMLDivElement): TruckNodes {
  return {
    root: el,
    chassis: el.querySelector<HTMLElement>("[data-chassis]"),
    brake: el.querySelector<SVGElement>("[data-brake]"),
    forklift: el.querySelector<HTMLElement>("[data-unload-forklift]"),
    pitch: "",
    braking: false,
  };
}

/** One composited transform per truck. Inner SVG wheel spins were repainting every frame. */
function syncTruckDom(n: TruckNodes, t: TruckBody) {
  n.root.style.transform = `translate3d(${t.x.toFixed(1)}px, 0, 0)`;

  if (n.chassis) {
    const flip = t.lane === 1 ? "scaleX(-1) " : "";
    const pitch = `${flip}rotate(${t.pitchDeg.toFixed(1)}deg)`;
    if (pitch !== n.pitch) {
      n.pitch = pitch;
      n.chassis.style.transform = pitch;
    }
  }

  if (n.brake && n.braking !== t.braking) {
    n.braking = t.braking;
    n.brake.style.opacity = t.braking ? "1" : "0";
  }

  if (!n.forklift) return;
  if (t.kind === "arrival" && !t.unloaded && t.v < 6 && t.unloadTimer < 1.32) {
    const p = Math.min(1, Math.max(0, (1.35 - t.unloadTimer) / 1.35));
    const y = p < 0.25 ? p * 24 : 6 + (p - 0.25) * 48;
    const op = p < 0.15 ? p / 0.15 : p > 0.85 ? (1 - p) / 0.15 : 1;
    n.forklift.style.opacity = op.toFixed(2);
    n.forklift.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
  } else if (n.forklift.style.opacity !== "0") {
    n.forklift.style.opacity = "0";
  }
}

export function HarborSkyline({
  arrivals,
  onArrivalDone,
}: {
  arrivals: TruckArrival[];
  onArrivalDone: (key: string) => void;
}) {
  const roadRef = useRef<HTMLDivElement | null>(null);
  const roadWidthRef = useRef(1200);
  const nodeMapRef = useRef<Map<string, TruckNodes>>(new Map());
  const trucksRef = useRef<TruckBody[] | null>(null);
  const onDoneRef = useRef(onArrivalDone);
  onDoneRef.current = onArrivalDone;

  // Roster triggers React render only when trucks enter or leave the road
  const [roster, setRoster] = useState<TruckBody[]>(() => createAmbientTrucks(1200));

  useEffect(() => {
    const el = roadRef.current;
    const w = el?.clientWidth || window.innerWidth || 1200;
    roadWidthRef.current = w;
    const initial = createAmbientTrucks(w);
    trucksRef.current = initial;
    setRoster(initial.map((t) => ({ ...t })));
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const nextW = entries[0]?.contentRect.width;
      if (nextW && nextW > 0) roadWidthRef.current = nextW;
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Enqueue arriving cargo semitrailers behind westbound traffic
  useEffect(() => {
    if (arrivals.length === 0) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const timers = arrivals.map((a) => window.setTimeout(() => onDoneRef.current(a.key), 600));
      return () => timers.forEach((id) => window.clearTimeout(id));
    }

    const w = roadWidthRef.current;
    let cur = trucksRef.current ?? createAmbientTrucks(w);
    let changed = false;
    for (const a of arrivals) {
      if (!cur.some((t) => t.id === a.key)) {
        cur = enqueueArrivalTruck(cur, a, w);
        changed = true;
      } else {
        // Update color/thumb if item enriched after spawn
        cur = cur.map((t) =>
          t.id === a.key ? { ...t, color: a.color, thumb: a.thumb ?? t.thumb } : t
        );
      }
    }
    trucksRef.current = cur;
    if (changed) {
      setRoster(cur.map((t) => ({ ...t })));
    }
  }, [arrivals]);

  // 60fps 1D multi-lane car-following + bumper physics loop (zero per-frame React commits)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      if (!document.hidden && !reducedMotion.matches && trucksRef.current) {
        const w = roadWidthRef.current;
        const { trucks, doneArrivalIds } = stepTruckTraffic(trucksRef.current, dt, w);
        trucksRef.current = trucks;

        for (const t of trucks) {
          const nodes = nodeMapRef.current.get(t.id);
          if (nodes) syncTruckDom(nodes, t);
        }

        if (doneArrivalIds.length > 0) {
          setRoster(trucks.map((t) => ({ ...t })));
          for (const id of doneArrivalIds) onDoneRef.current(id);
        }
      }

      raf = window.requestAnimationFrame(frame);
    };

    raf = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  const tapTruckBrakes = (id: string) => {
    const target = trucksRef.current?.find((t) => t.id === id);
    if (!target) return;
    target.brakeHoldTimer = 1.65;
    target.pitchVel -= 14;
    target.braking = true;
  };

  return (
    <div
      data-dock-surface
      aria-hidden="true"
      dir="ltr"
      style={{ height: "calc(194px + env(safe-area-inset-top, 0px))" }}
      className="pointer-events-none absolute inset-x-0 top-0 overflow-hidden shadow-[0_14px_28px_rgba(3,8,16,0.75)]"
    >
      {/* Night sky behind the 60px nav HUD + harbor horizon */}
      <div
        style={{ bottom: "8px" }}
        className="absolute inset-x-0 top-0 bg-[linear-gradient(180deg,#080c14_0%,#0b101b_36%,#101826_100%)]"
      />

      {/* Lowered horizon band: sits cleanly below the 60px nav buttons */}
      <div
        style={{ top: "calc(60px + env(safe-area-inset-top, 0px))" }}
        className="absolute inset-x-0 h-[134px]"
      >
        {/* Distant skyline & port cranes */}
        <svg viewBox="0 0 1200 60" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 top-[18px] h-[52px] w-full opacity-[0.26]">
          <path d="M0 60 V44 H60 V30 H90 V44 H160 V36 H220 V20 H236 V36 H300 V44 H420 V28 H470 V44 H560 V40 H640 V24 H660 V40 H760 V46 H860 V32 H900 V46 H1000 V38 H1080 V26 H1100 V38 H1200 V60 Z" fill="#33405a" />
          <path d="M980 60 V8 M960 10 H1060 M1040 10 V30" stroke="#3c4c6b" strokeWidth="4" fill="none" />
          <path d="M300 60 V14 M284 16 H370 M354 16 V34" stroke="#3c4c6b" strokeWidth="4" fill="none" />
        </svg>
        {/* Gantry crane */}
        <div className="absolute left-[5%] top-[6px] h-[90px] w-[150px] sm:left-[8%]">
          <span className="absolute left-3 top-2 h-[86px] w-2 bg-[#c8d64a]/70" />
          <span className="absolute right-3 top-2 h-[86px] w-2 bg-[#c8d64a]/70" />
          <span className="absolute left-0 top-1 h-3 w-full bg-[#DBFA38]/80" />
          <span className="crane-trolley absolute left-4 top-0 flex flex-col items-center">
            <span className="h-3 w-8 rounded-sm bg-[#F96928]" />
            <span className="h-7 w-px bg-white/60" />
            <span className="h-1.5 w-7 rounded-sm bg-[#F96928]" />
          </span>
        </div>
        {/* Two-lane asphalt quay road */}
        <div ref={roadRef} className="absolute inset-x-0 top-[62px] h-[54px] bg-[#151922] border-t border-white/[0.06]">
          {/* Lane center divider */}
          <div className="absolute inset-x-0 top-[26px] h-[2px] bg-[repeating-linear-gradient(90deg,rgba(219,250,56,0.35)_0_18px,transparent_18px_36px)]" />

          {roster.map((t) => {
            const isArrival = t.kind === "arrival";
            const topCls =
              t.lane === 0
                ? isArrival
                  ? "top-[-17px] z-10"
                  : "top-[-11px] z-10"
                : "top-[16px] z-20";
            const sizeCls = isArrival
              ? "h-[43px] w-[168px]"
              : t.lane === 0
              ? "h-[37px] w-[120px]"
              : "h-[38px] w-[124px]";

            return (
              <div
                key={t.id}
                ref={(el) => {
                  if (el) {
                    const nodes = bindTruck(el);
                    nodeMapRef.current.set(t.id, nodes);
                    const live = trucksRef.current?.find((x) => x.id === t.id) ?? t;
                    syncTruckDom(nodes, live);
                  } else {
                    nodeMapRef.current.delete(t.id);
                  }
                }}
                onClick={() => tapTruckBrakes(t.id)}
                className={`pointer-events-auto absolute left-0 ${topCls} cursor-pointer select-none`}
              >
                <div
                  data-chassis
                  style={{
                    transformOrigin: "50% 84%",
                    transform: t.lane === 1 ? "scaleX(-1)" : undefined,
                  }}
                >
                  <Semitrailer container={t.color} thumb={t.thumb} className={sizeCls} />
                </div>
                {isArrival && (
                  <div
                    data-unload-forklift
                    style={{ opacity: 0 }}
                    className="pointer-events-none absolute left-[88px] top-[20px] z-30"
                  >
                    <Forklift className="h-7 w-9" load={t.color} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {/* Quay edge + lapping waterline foam */}
        <div className="quay-hazard absolute inset-x-0 top-[116px] h-[10px] bg-[#1d222c]" />
        <svg
          viewBox="0 0 800 12"
          preserveAspectRatio="none"
          className="quay-lap absolute inset-x-0 top-[124px] h-[10px] w-[104%]"
        >
          <path
            d="M0 4 Q20 9 40 4 T80 4 T120 4 T160 4 T200 4 T240 4 T280 4 T320 4 T360 4 T400 4 T440 4 T480 4 T520 4 T560 4 T600 4 T640 4 T680 4 T720 4 T760 4 T800 4"
            fill="none"
            stroke="rgba(168, 212, 255, 0.42)"
            strokeWidth="1.8"
          />
        </svg>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Quay slab with an ambient shuttling forklift                         */
/* ------------------------------------------------------------------ */

export function QuayStrip({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div data-dock-surface className={`relative rounded-2xl bg-[#171b23] pb-11 shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)] ${className}`}>
      <div aria-hidden="true" className="quay-hazard h-2 rounded-t-2xl" />
      <div className="relative px-4 pt-4 sm:px-6">{children}</div>
      <div aria-hidden="true" dir="ltr" className="forklift-track pointer-events-none absolute inset-x-3 bottom-2 h-9">
        <div className="forklift-shuttle absolute bottom-0 left-0">
          <Forklift className="h-8 w-10" load="#C2826B" />
        </div>
      </div>
      <div aria-hidden="true" className="absolute inset-x-6 -bottom-2 flex justify-between">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-3 w-4 rounded-b-md bg-[#2a303c]" />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Forklift run: carries a parcel from one point to a unit             */
/* ------------------------------------------------------------------ */

export interface ForkliftTrip {
  key: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  color: string;
}

export function ForkliftRun({ trip, onDone }: { trip: ForkliftTrip; onDone: () => void }) {
  const goingLeft = trip.to.x < trip.from.x;
  const midY = Math.min(trip.from.y, trip.to.y) - 50;
  return (
    <motion.div
      aria-hidden="true"
      dir="ltr"
      className="pointer-events-none fixed left-0 top-0 z-[130]"
      initial={{ x: trip.from.x - 22, y: trip.from.y - 18, scale: 0.6, opacity: 0 }}
      animate={{
        x: [trip.from.x - 22, (trip.from.x + trip.to.x) / 2 - 22, trip.to.x - 22],
        y: [trip.from.y - 18, midY, trip.to.y - 18],
        scale: [0.8, 1.1, 0.7],
        opacity: [1, 1, 0],
      }}
      transition={{ duration: FORKLIFT_SECONDS, times: [0, 0.5, 1], ease: EASE_OUT }}
      onAnimationComplete={onDone}
    >
      <div className={goingLeft ? "-scale-x-100" : undefined}>
        <Forklift className="h-10 w-12 drop-shadow-[0_6px_6px_rgba(0,0,0,0.6)]" load={trip.color} />
      </div>
    </motion.div>
  );
}
