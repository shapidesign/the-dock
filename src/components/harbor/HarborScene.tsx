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
/* Water: dark ocean with layered rolling swells, crests & foam        */
/* ------------------------------------------------------------------ */

const SWELL_CREST =
  "M0 36 C48 36 72 13 112 13 C152 13 174 45 214 45 C254 45 280 19 318 19 C356 19 382 47 422 47 C462 47 492 15 530 15 C566 15 582 36 600 36 " +
  "C648 36 672 13 712 13 C752 13 774 45 814 45 C854 45 880 19 918 19 C956 19 982 47 1022 47 C1062 47 1092 15 1130 15 C1166 15 1182 36 1200 36";

const SWELL_CHOP =
  "M24 54 Q52 46 80 54 M168 58 Q202 48 236 58 M342 53 Q370 45 398 53 M476 59 Q514 49 552 59 " +
  "M624 54 Q652 46 680 54 M768 58 Q802 48 836 58 M942 53 Q970 45 998 53 M1076 59 Q1114 49 1152 59";

const OCEAN_SWELLS = [
  { top: "17%", height: 68, dur: "34s", rev: false, fill: "rgba(16, 40, 68, 0.52)", crest: "rgba(148, 198, 255, 0.24)", strokeW: 1.4 },
  { top: "28%", height: 78, dur: "26s", rev: true, fill: "rgba(11, 30, 52, 0.58)", crest: "rgba(130, 186, 248, 0.22)", strokeW: 1.5 },
  { top: "41%", height: 88, dur: "39s", rev: false, fill: "rgba(14, 36, 62, 0.56)", crest: "rgba(156, 206, 255, 0.25)", strokeW: 1.6 },
  { top: "55%", height: 96, dur: "29s", rev: true, fill: "rgba(9, 25, 45, 0.64)", crest: "rgba(136, 192, 252, 0.22)", strokeW: 1.7 },
  { top: "70%", height: 108, dur: "43s", rev: false, fill: "rgba(12, 32, 56, 0.62)", crest: "rgba(160, 210, 255, 0.26)", strokeW: 1.8 },
  { top: "84%", height: 118, dur: "31s", rev: true, fill: "rgba(6, 18, 34, 0.72)", crest: "rgba(142, 196, 255, 0.24)", strokeW: 1.9 },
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
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[linear-gradient(180deg,#091728_0%,#081525_24%,#06111f_58%,#040a14_100%)]"
    >
      {/* Subtle moonlit horizon sheen on the water */}
      <div className="absolute inset-x-0 top-[15%] h-[42%] bg-[radial-gradient(65%_50%_at_50%_0%,rgba(66,126,196,0.16),transparent_75%)]" />

      {/* Layered rolling ocean swell bodies + moonlit wave crests + surface chop */}
      {OCEAN_SWELLS.map((w, i) => (
        <svg
          key={i}
          viewBox="0 0 1200 96"
          preserveAspectRatio="none"
          className={`${w.rev ? "wave-layer-reverse" : "wave-layer"} absolute w-[200%]`}
          style={{
            top: w.top,
            height: `${w.height}px`,
            animationDuration: w.dur,
            animationDelay: `${-i * 4.7}s`,
          }}
        >
          <path d={`${SWELL_CREST} L1200 96 L0 96 Z`} fill={w.fill} />
          <path
            d={SWELL_CREST}
            fill="none"
            stroke={w.crest}
            strokeWidth={w.strokeW}
            strokeLinecap="round"
          />
          <path
            d={SWELL_CHOP}
            fill="none"
            stroke="rgba(176, 216, 255, 0.16)"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      ))}

      {/* Moonlit specular glints dancing across crests */}
      {[10, 26, 44, 61, 78, 91].map((left, i) => (
        <span
          key={left}
          className="glint absolute h-[1.5px] w-12 rounded-full bg-[#a8d0ff]"
          style={{
            left: `${left}%`,
            top: `${24 + ((i * 13) % 62)}%`,
            animationDelay: `${i * 1.15}s`,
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
