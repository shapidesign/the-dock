"use client";

import React, { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { motion, useAnimate } from "motion/react";
import {
  AMBIENT_SCALE,
  ARRIVAL_SCALE,
  TOW_VIEW_WIDTH,
  UNLOAD_SECONDS,
  ambientTruckCount,
  createAmbientTrucks,
  enqueueArrivalTruck,
  setAmbientTarget,
  stepTruckTraffic,
  trailerViewWidth,
  type TruckBody,
} from "@/lib/dock-utils";
import { armAudio, honk } from "@/lib/harbor-sound";
import { HORIZON, perspective, surfaceHeight, useSwellRide } from "@/lib/sea";
import { EASE_OUT } from "./motion";

/* ------------------------------------------------------------------ */
/* Vehicles                                                            */
/* ------------------------------------------------------------------ */

function Cab({ fill }: { fill: string }) {
  return (
    <g transform="translate(40 0) scale(-1 1)">
      <path d="M4 22 Q4 14 12 14 H30 L36 24 V42 H4 Z" fill={fill} />
      <path d="M14 18 H28 L32 25 H14 Z" fill="#0B0E14" />
      <rect x="4" y="36" width="32" height="3" fill="rgba(0,0,0,0.2)" />
    </g>
  );
}

function BrakeLights({ w }: { w: number }) {
  return (
    <g data-brake style={{ opacity: 0, transition: "opacity 90ms linear" }}>
      <circle cx={w - 5} cy="39" r="6.5" fill="rgba(240,68,56,0.38)" />
      <rect x={w - 9} y="35.5" width="4" height="6.5" rx="1.2" fill="#F04438" />
    </g>
  );
}

function Wheels({ xs }: { xs: number[] }) {
  return xs.map((cx) => (
    <g key={cx}>
      <circle cx={cx} cy="44" r="6" fill="#0B0E14" />
      <circle cx={cx} cy="44" r="2.6" fill="#6b7280" />
      <line x1={cx - 3.6} y1="44" x2={cx + 3.6} y2="44" stroke="#1f2430" strokeWidth="1.2" />
      <line x1={cx} y1="40.4" x2={cx} y2="47.6" stroke="#1f2430" strokeWidth="1.2" />
    </g>
  ));
}

function Semitrailer({ containers, thumb }: { containers: string[]; thumb?: string | null }) {
  const clipId = useId();
  const w = trailerViewWidth(containers.length);
  const boxW = containers.length <= 1 ? 116 : 40;
  return (
    <svg viewBox={`0 0 ${w} 52`} className="block h-full w-full" aria-hidden="true">
      <BrakeLights w={w} />
      <g data-cargo>
        {containers.map((color, i) => {
          const x = 40 + i * (boxW + 2);
          return (
            <g key={i}>
              <rect x={x} y="6" width={boxW} height="32" rx="2" fill={color} />
              {Array.from({ length: Math.floor((boxW - 12) / 12) }, (_, k) => (
                <rect key={k} x={x + 12 + k * 12} y="9" width="2" height="26" fill="rgba(0,0,0,0.14)" />
              ))}
            </g>
          );
        })}
        {thumb && containers.length === 1 && (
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
      </g>
      <rect x="34" y="38" width={w - 40} height="4" rx="1" fill="#2A303C" />
      <rect x={w - 8} y="37" width="2.5" height="4" rx="0.8" fill="#7A271A" />
      <Cab fill="#EEF0F3" />
      <rect x="3.5" y="32" width="2.5" height="3.5" rx="0.8" fill="#FAF675" />
      <Wheels xs={[14, 28, w - 52, w - 38, w - 20]} />
    </svg>
  );
}

function TowTruck() {
  const w = TOW_VIEW_WIDTH;
  return (
    <svg viewBox={`0 0 ${w} 52`} className="block h-full w-full" aria-hidden="true">
      <BrakeLights w={w} />
      <rect x="38" y="30" width="52" height="8" rx="1" fill="#C99700" />
      <path d="M48 30 L84 10" stroke="#2A303C" strokeWidth="4" strokeLinecap="round" />
      <path d="M84 10 V30" stroke="#9aa3b2" strokeWidth="1.2" />
      <path d="M81 30 Q84 36 87 30" fill="none" stroke="#9aa3b2" strokeWidth="1.6" />
      <rect x="34" y="38" width={w - 40} height="4" rx="1" fill="#2A303C" />
      <Cab fill="#F5B700" />
      <rect className="tow-beacon" x="15" y="9" width="8" height="5" rx="1.5" fill="#FF9F1C" />
      <rect x="3.5" y="32" width="2.5" height="3.5" rx="0.8" fill="#FAF675" />
      <Wheels xs={[14, 28, 70, 84]} />
    </svg>
  );
}

export function Forklift({ className = "h-9 w-11", load }: { className?: string; load?: string }) {
  return (
    <svg viewBox="0 0 56 44" className={className} aria-hidden="true">
      <rect x="40" y="4" width="3" height="32" rx="1" fill="#2A303C" />
      <rect x="40" y="33" width="15" height="3" rx="1" fill="#2A303C" />
      {load && <rect data-load x="42" y="19" width="13" height="13" rx="1.5" fill={load} />}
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

export function GantryCrane({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`[container-type:inline-size] ${className}`}>
      <span className="absolute -bottom-1 left-3 top-2 w-2 bg-[#c8d64a]/70" />
      <span className="absolute -bottom-1 right-3 top-2 w-2 bg-[#c8d64a]/70" />
      <span className="absolute left-0 top-1 h-3 w-full bg-[#DBFA38]/80" />
      <span className="crane-trolley absolute left-4 top-0 flex flex-col items-center">
        <span className="h-3 w-8 rounded-sm bg-[#F96928]" />
        <span className="h-7 w-px bg-white/60" />
        <span className="h-1.5 w-7 rounded-sm bg-[#F96928]" />
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Water: one canvas painted from the same surface ships and fish ride */
/* ------------------------------------------------------------------ */

const WATER_ROWS = 30;
const ROW_CURVE = 1.7;
const FAR = { face: [11, 32, 58], trough: [6, 18, 34], ridge: 0.1 };
const NEAR = { face: [22, 58, 96], trough: [4, 12, 24], ridge: 0.3 };
const mix = (a: number[], b: number[], u: number) => a.map((v, i) => Math.round(v + (b[i] - v) * u));
const rgb = (c: number[], a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
/** Stable 0..1 hash so foam and glints speckle without flickering position every frame */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

function paintSea(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  ctx.clearRect(0, 0, w, h);
  const step = Math.max(6, Math.round(w / 220));
  for (let j = 0; j < WATER_ROWS; j++) {
    const u = j / (WATER_ROWS - 1);
    const yNorm = HORIZON + (1 - HORIZON) * Math.pow(u, ROW_CURVE);
    const base = yNorm * h;
    const nextBase = (HORIZON + (1 - HORIZON) * Math.pow((j + 1) / (WATER_ROWS - 1), ROW_CURVE)) * h;
    const p = perspective(yNorm);
    const pts: number[] = [];
    for (let x = -step; x <= w + step; x += step) pts.push(x, base + surfaceHeight(x, yNorm, t));

    // Wave face: lit just under the crest, settling into trough before the next row
    const crestTop = base - 10 * p;
    const span = Math.max(6, nextBase - crestTop + 10);
    const grad = ctx.createLinearGradient(0, crestTop, 0, crestTop + span);
    grad.addColorStop(0, rgb(mix(FAR.face, NEAR.face, u)));
    grad.addColorStop(0.5, rgb(mix(mix(FAR.face, NEAR.face, u), mix(FAR.trough, NEAR.trough, u), 0.6)));
    grad.addColorStop(1, rgb(mix(FAR.trough, NEAR.trough, u)));
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.lineTo(w + step, h);
    ctx.lineTo(-step, h);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Moonlit ridge along the crest line
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.strokeStyle = `rgba(150, 204, 255, ${FAR.ridge + (NEAR.ridge - FAR.ridge) * u})`;
    ctx.lineWidth = 0.8 + u * 0.9;
    ctx.stroke();

    // Foam flecks and glints where the crest peaks
    const peak = -4.5 * p;
    for (let i = 2; i < pts.length - 2; i += 2) {
      const lift = pts[i + 1] - base;
      if (lift > peak) continue;
      const seed = hash(Math.round(pts[i] / step) * 31 + j * 7);
      const flicker = 0.5 + 0.5 * Math.sin(t * (1.3 + seed * 1.7) + seed * 40);
      const strength = Math.min(1, (peak - lift) / (2.2 * p));
      if (seed < 0.55) {
        ctx.fillStyle = `rgba(214, 234, 255, ${(0.18 + 0.4 * strength) * flicker * (0.4 + u * 0.6)})`;
        ctx.fillRect(pts[i] + seed * step, pts[i + 1] - 0.5, 1.5 + 2 * u * seed, 1 + u);
      } else if (seed > 0.93 && u > 0.25) {
        ctx.fillStyle = `rgba(200, 228, 255, ${0.34 * strength * flicker * u})`;
        ctx.fillRect(pts[i] - 6 * u, pts[i + 1] - 1, 10 + 16 * u, 1.4);
      }
    }
  }
}

export function HarborWater() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const sync = () =>
      document.documentElement.classList.toggle("scene-paused", document.hidden);
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paintSea(ctx, w, h, performance.now() / 1000);
    };
    resize();
    window.addEventListener("resize", resize);
    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      // ~30fps is plenty for a slow swell and halves the paint cost
      if (now - last > 32 && !reduced.matches) {
        last = now;
        paintSea(ctx, w, h, now / 1000);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[linear-gradient(180deg,#061322_0%,#07182c_28%,#051120_64%,#030913_100%)]"
    >
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
      {/* Moonlit sheen over the far water */}
      <div className="absolute inset-x-0 top-[10%] h-[46%] bg-[radial-gradient(65%_55%_at_50%_8%,rgba(58,134,214,0.2),transparent_76%)]" />
      <SeaLife />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Sea life: the occasional dolphin pod leap or cruising shark fin     */
/* ------------------------------------------------------------------ */

type Critter = { key: number; kind: "dolphin" | "shark"; top: number; dir: 1 | -1; dur: number };

const DOLPHIN_TIMES = [0, 0.1, 0.2, 0.4, 0.5, 0.6, 0.8, 0.9, 1];
const SPLASH_AT = [0.03, 0.18, 0.43, 0.58, 0.83, 0.97];
const SPLASH_TIMES = [0, ...SPLASH_AT.flatMap((c) => [c - 0.02, c, c + 0.02]), 1];
const SPLASH_OPACITY = [0, ...SPLASH_AT.flatMap(() => [0, 0.85, 0]), 0];

function SeaLife() {
  const [critter, setCritter] = useState<Critter | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (critter) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const id = window.setTimeout(
      () => {
        if (document.hidden || reduced.matches) return setRetry((n) => n + 1);
        const kind = Math.random() < 0.55 ? "dolphin" : "shark";
        setCritter({
          key: Date.now(),
          kind,
          top: 34 + Math.random() * 52,
          dir: Math.random() < 0.5 ? 1 : -1,
          dur: kind === "dolphin" ? 7 + Math.random() * 2 : 10 + Math.random() * 3,
        });
      },
      (retry === 0 ? 12 : 25) * 1000 + Math.random() * 35000
    );
    return () => window.clearTimeout(id);
  }, [critter, retry]);

  if (!critter) return null;
  const off = ["-20vw", "110vw"];
  const [from, to] = critter.dir === 1 ? off : [...off].reverse();
  const timing = { duration: critter.dur, ease: "linear" } as const;

  return (
    <motion.div
      key={critter.key}
      className="absolute left-0 h-20 w-24"
      style={{ top: `${critter.top}%` }}
      initial={{ x: from }}
      animate={{ x: to }}
      transition={timing}
      onAnimationComplete={() => setCritter(null)}
    >
      <SwellRider>
      <div className={`relative h-full w-full ${critter.dir === -1 ? "-scale-x-100" : ""}`}>
        {/* Clip box bottom edge is the waterline: anything below it is submerged */}
        <div className="absolute inset-x-0 top-0 h-16 overflow-hidden">
          {critter.kind === "dolphin" ? (
            <motion.svg
              viewBox="0 0 64 26"
              className="absolute left-4 top-[30px] h-[26px] w-16"
              initial={{ y: 50 }}
              animate={{ y: [50, -2, 50, 50, 4, 50, 50, 0, 50], rotate: [-35, 0, 35, -35, 0, 35, -35, 0, 35] }}
              transition={{ ...timing, times: DOLPHIN_TIMES, ease: "easeInOut" }}
            >
              <path d="M2 16 Q14 6 34 8 Q48 9 58 14 L63 13 L58 17 Q46 22 30 21 Q14 20 2 16 Z" fill="#7d9ab3" />
              <path d="M14 18 Q30 22 52 17" stroke="#c9d8e4" strokeWidth="2" fill="none" strokeLinecap="round" />
              <path d="M28 8 L33 1 L38 9 Z" fill="#6a879f" />
              <path d="M5 15 L0 9 L7 14 L0 22 Z" fill="#6a879f" />
              <circle cx="52" cy="13" r="1" fill="#0B0E14" />
            </motion.svg>
          ) : (
            <motion.svg
              viewBox="0 0 30 24"
              className="absolute left-8 top-10 h-6 w-[30px]"
              initial={{ y: 26 }}
              animate={{ y: [26, 0, 0, 26] }}
              transition={{ ...timing, times: [0, 0.12, 0.88, 1] }}
            >
              <path d="M30 24 Q26 8 10 0 Q16 12 13 24 Z" fill="#4f6072" />
            </motion.svg>
          )}
        </div>
        {critter.kind === "dolphin" ? (
          <motion.span
            className="absolute left-8 top-[62px] h-1.5 w-10 rounded-full border border-white/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: SPLASH_OPACITY }}
            transition={{ ...timing, times: SPLASH_TIMES }}
          />
        ) : (
          <motion.svg
            viewBox="0 0 60 10"
            className="absolute -left-6 top-[60px] h-2.5 w-[60px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.7, 0.7, 0] }}
            transition={{ ...timing, times: [0, 0.12, 0.88, 1] }}
          >
            <path d="M58 4 L4 1 M58 4 L4 9" stroke="rgba(200,226,255,0.6)" strokeWidth="1.2" fill="none" />
          </motion.svg>
        )}
      </div>
      </SwellRider>
    </motion.div>
  );
}

/** Heaves and rolls its children with the shared swell; sits outside any mirroring so roll stays true */
function SwellRider({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useSwellRide(ref, { measureEvery: 1, gain: 1.4 });
  return (
    <div ref={ref} className="h-full w-full" style={{ transformOrigin: "50% 80%" }}>
      {children}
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
  cargo: SVGElement | null;
  horn: HTMLElement | null;
  pitch: string;
  brakeOn: boolean;
  hornOn: boolean;
  cargoOn: boolean;
};

function bindTruck(el: HTMLDivElement): TruckNodes {
  return {
    root: el,
    chassis: el.querySelector<HTMLElement>("[data-chassis]"),
    brake: el.querySelector<SVGElement>("[data-brake]"),
    cargo: el.querySelector<SVGElement>("[data-cargo]"),
    horn: el.querySelector<HTMLElement>("[data-horn]"),
    pitch: "",
    brakeOn: false,
    hornOn: false,
    cargoOn: true,
  };
}

/** Vertical px between the westbound (top -11) and eastbound (top 16) lane positions */
const LANE_SPACING = 27;

/** Container leaves the trailer at this share of the unload (forklift has its forks under it). */
const LIFT_AT = 0.35;

/** 0..1 while an arrival is parked and being unloaded, else -1. */
function unloadProgress(t: TruckBody) {
  return t.kind === "arrival" && !t.unloaded && t.unloadTimer < UNLOAD_SECONDS ? 1 - t.unloadTimer / UNLOAD_SECONDS : -1;
}

/** One composited transform per truck. Inner SVG wheel spins were repainting every frame. */
function syncTruckDom(n: TruckNodes, t: TruckBody, now: number) {
  const p = t.passing;
  const shift = p?.shift ?? 0;
  // Overtakers slide across the 27px between lane centers and nose toward where they're steering
  n.root.style.transform = `translate3d(${t.x.toFixed(1)}px, ${(shift * (t.lane === 0 ? LANE_SPACING : -LANE_SPACING)).toFixed(1)}px, 0)`;
  n.root.style.zIndex = shift > 0.5 ? (t.lane === 0 ? "20" : "10") : "";

  if (n.chassis) {
    const flip = t.lane === 1 ? "scaleX(-1) " : "";
    const steering = !p ? 0 : p.phase === "out" ? 1 : p.phase === "in" || (p.phase === "abort" && shift < 1) ? -1 : 0;
    const steer = steering * (t.lane === 0 ? -2.2 : 2.2);
    const pitch = `${flip}rotate(${(t.pitchDeg + steer).toFixed(1)}deg)`;
    if (pitch !== n.pitch) {
      n.pitch = pitch;
      n.chassis.style.transform = pitch;
    }
  }

  const brakeOn = t.broken ? Math.floor(now / 380) % 2 === 0 : t.braking;
  if (n.brake && n.brakeOn !== brakeOn) {
    n.brakeOn = brakeOn;
    n.brake.style.opacity = brakeOn ? "1" : "0";
  }

  const hornOn = t.hornFlash > 0;
  if (n.horn && n.hornOn !== hornOn) {
    n.hornOn = hornOn;
    n.horn.style.opacity = hornOn ? "1" : "0";
  }

  const cargoOn = !(t.kind === "arrival" && (t.unloaded || unloadProgress(t) >= LIFT_AT));
  if (n.cargo && n.cargoOn !== cargoOn) {
    n.cargoOn = cargoOn;
    n.cargo.style.opacity = cargoOn ? "1" : "0";
  }
}

/* Yard forklift: parked above the road, drives down to the parked arrival and back */
const YARD_Y = -46;
const TRUCK_Y = -20;
const smooth = (u: number) => u * u * (3 - 2 * u);
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

type YardNodes = { root: HTMLDivElement; lift: HTMLElement | null; load: SVGElement | null; x: number | null };

function syncYardForklift(n: YardNodes, trucks: TruckBody[], roadWidth: number) {
  const t = trucks.find((x) => unloadProgress(x) >= 0);
  if (t) n.x = t.x + t.length / 2 - 20;
  const p = t ? unloadProgress(t) : -1;
  let y = YARD_Y;
  let loaded = false;
  if (p >= 0 && p < LIFT_AT) {
    y = lerp(YARD_Y, TRUCK_Y, smooth(p / LIFT_AT));
  } else if (p >= LIFT_AT && p < 0.5) {
    y = TRUCK_Y - ((p - LIFT_AT) / (0.5 - LIFT_AT)) * 3;
    loaded = true;
  } else if (p >= 0.5 && p < 0.85) {
    y = lerp(TRUCK_Y - 3, YARD_Y, smooth((p - 0.5) / 0.35));
    loaded = true;
  } else if (p >= 0.85) {
    loaded = p < 0.92;
  }
  n.root.style.transform = `translate3d(${(n.x ?? roadWidth * 0.44 - 20).toFixed(1)}px, 0, 0)`;
  if (n.lift) n.lift.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
  if (n.load) {
    n.load.style.visibility = loaded ? "visible" : "hidden";
    if (t) n.load.setAttribute("fill", t.color);
  }
}

// The idle scene rests after this long without input, so references get the attention
const SCENE_REST_MS = 9000;

export function HarborSkyline({
  arrivals,
  itemCount,
  compact = false,
  onArrivalDone,
}: {
  arrivals: TruckArrival[];
  /** Cargo in the harbor; more cargo means a busier road */
  itemCount: number;
  /** Road-only strip under the header, without the horizon and crane */
  compact?: boolean;
  onArrivalDone: (key: string) => void;
}) {
  const roadRef = useRef<HTMLDivElement | null>(null);
  const yardRef = useRef<YardNodes | null>(null);
  const roadWidthRef = useRef(1200);
  const nodeMapRef = useRef<Map<string, TruckNodes>>(new Map());
  const trucksRef = useRef<TruckBody[] | null>(null);
  const onDoneRef = useRef(onArrivalDone);
  useEffect(() => {
    onDoneRef.current = onArrivalDone;
  }, [onArrivalDone]);

  // Roster triggers React render only when trucks enter, leave, or swap trailers
  const [roster, setRoster] = useState<TruckBody[]>(() => createAmbientTrucks(1200));

  useEffect(() => armAudio(), []);

  const [resting, setResting] = useState(false);
  const restingRef = useRef(false);
  useEffect(() => {
    let timer = 0;
    const wake = () => {
      window.clearTimeout(timer);
      if (restingRef.current) {
        restingRef.current = false;
        setResting(false);
      }
      timer = window.setTimeout(() => {
        restingRef.current = true;
        setResting(true);
      }, SCENE_REST_MS);
    };
    wake();
    const events = ["pointermove", "pointerdown", "keydown", "scroll", "wheel", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, wake, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, wake));
    };
  }, []);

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

  // Fleet follows the catalog size, capped so narrow screens don't gridlock
  useEffect(() => {
    if (!trucksRef.current) return;
    const w = roadWidthRef.current;
    const target = Math.min(ambientTruckCount(itemCount), Math.max(2, Math.floor(w / 110)));
    const next = setAmbientTarget(trucksRef.current, target, w);
    trucksRef.current = next;
    setRoster(next.map((t) => ({ ...t })));
  }, [itemCount]);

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
          t.id === a.key ? { ...t, color: a.color, containers: [a.color], thumb: a.thumb ?? t.thumb } : t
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

      // A delivery always plays out; ambient traffic rests when nobody is around
      const delivering = trucksRef.current?.some((t) => t.kind === "arrival") ?? false;
      if (!document.hidden && !reducedMotion.matches && trucksRef.current && (delivering || !restingRef.current)) {
        const w = roadWidthRef.current;
        const { trucks, doneArrivalIds, honkIds, rosterChanged } = stepTruckTraffic(trucksRef.current, dt, w);
        trucksRef.current = trucks;

        for (const t of trucks) {
          const nodes = nodeMapRef.current.get(t.id);
          if (nodes) syncTruckDom(nodes, t, now);
        }
        if (yardRef.current) syncYardForklift(yardRef.current, trucks, w);
        if (honkIds.length > 0) honk();

        if (rosterChanged) setRoster(trucks.map((t) => ({ ...t })));
        for (const id of doneArrivalIds) onDoneRef.current(id);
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
      style={{ height: compact ? "calc(var(--hud-h, 60px) + 84px)" : "calc(var(--hud-h, 60px) + 160px)" }}
      className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden shadow-[0_16px_32px_rgba(3,8,16,0.8)] ${
        resting ? "scene-paused" : ""
      }`}
    >
      {/* Night sky behind the 60px nav HUD + breathing sky band above cranes */}
      <div
        style={{ bottom: "8px" }}
        className="absolute inset-x-0 top-0 bg-[linear-gradient(180deg,#080c14_0%,#0a0f1a_42%,#101826_100%)]"
      />

      {/* Lowered horizon band: 26px clean sky gap below the 60px nav bar */}
      <div
        style={{ top: compact ? "calc(var(--hud-h, 60px) - 50px)" : "calc(var(--hud-h, 60px) + 26px)" }}
        className="absolute inset-x-0 h-[134px]"
      >
        {!compact && (
          <>
            {/* Distant skyline & port cranes */}
            <svg viewBox="0 0 1200 60" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 top-[18px] h-[52px] w-full opacity-[0.26]">
              <path d="M0 60 V44 H60 V30 H90 V44 H160 V36 H220 V20 H236 V36 H300 V44 H420 V28 H470 V44 H560 V40 H640 V24 H660 V40 H760 V46 H860 V32 H900 V46 H1000 V38 H1080 V26 H1100 V38 H1200 V60 Z" fill="#33405a" />
              <path d="M980 60 V8 M960 10 H1060 M1040 10 V30" stroke="#3c4c6b" strokeWidth="4" fill="none" />
              <path d="M300 60 V14 M284 16 H370 M354 16 V34" stroke="#3c4c6b" strokeWidth="4" fill="none" />
            </svg>
            <GantryCrane className="absolute left-[5%] top-[6px] h-[90px] w-[150px] sm:left-[8%]" />
          </>
        )}
        {/* Two-lane asphalt quay road */}
        <div ref={roadRef} className="absolute inset-x-0 top-[62px] h-[54px] bg-[#151922] border-t border-white/[0.06]">
          {/* Lane center divider */}
          <div className="absolute inset-x-0 top-[26px] h-[2px] bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.2)_0_18px,transparent_18px_36px)]" />

          {/* Yard forklift + its drop stack, parked above the unloading bay */}
          <div
            ref={(el) => {
              if (!el || yardRef.current?.root === el) return;
              const load = el.querySelector<SVGElement>("[data-load]");
              if (load) load.style.visibility = "hidden";
              yardRef.current = { root: el, lift: el.querySelector<HTMLElement>("[data-lift]"), load, x: null };
            }}
            className="pointer-events-none absolute left-0 top-0 z-30"
          >
            <span className="absolute left-[40px] top-[-24px] h-[10px] w-[26px] rounded-[2px] bg-[#6878F6]/80" />
            <span className="absolute left-[40px] top-[-34px] h-[10px] w-[26px] rounded-[2px] bg-[#C2826B]/80" />
            <div data-lift style={{ transform: `translate3d(0, ${YARD_Y}px, 0)` }}>
              <Forklift className="h-7 w-9" load="#F96928" />
            </div>
          </div>

          {roster.map((t) => {
            const scale = t.kind === "arrival" ? ARRIVAL_SCALE : AMBIENT_SCALE;
            const top = t.lane === 1 ? 16 : t.kind === "arrival" ? -17 : -11;
            return (
              <div
                key={t.id}
                ref={(el) => {
                  if (el) {
                    const nodes = bindTruck(el);
                    nodeMapRef.current.set(t.id, nodes);
                    const live = trucksRef.current?.find((x) => x.id === t.id) ?? t;
                    syncTruckDom(nodes, live, performance.now());
                  } else {
                    nodeMapRef.current.delete(t.id);
                  }
                }}
                onClick={() => tapTruckBrakes(t.id)}
                style={{ top }}
                className={`pointer-events-auto absolute left-0 ${t.lane === 1 ? "z-20" : "z-10"} cursor-pointer select-none`}
              >
                <div
                  data-chassis
                  className="relative"
                  style={{
                    width: t.length,
                    height: Math.round(52 * scale),
                    transformOrigin: "50% 84%",
                    transform: t.lane === 1 ? "scaleX(-1)" : undefined,
                  }}
                >
                  {t.kind === "tow" ? <TowTruck /> : <Semitrailer containers={t.containers} thumb={t.thumb} />}
                  <span
                    data-horn
                    style={{ opacity: 0, transition: "opacity 120ms linear" }}
                    className="absolute -left-3 top-[22%] h-4 w-3"
                  >
                    <svg viewBox="0 0 12 16" className="h-full w-full">
                      <path
                        d="M9 3 Q5 8 9 13 M5 1 Q0 8 5 15"
                        stroke="#FAF675"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        fill="none"
                      />
                    </svg>
                  </span>
                </div>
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
/* Access road: runs down the inline-start edge from the skyline road, */
/* with a T-junction into each quay / pier deck                        */
/* ------------------------------------------------------------------ */

const ROAD_LANE =
  "bg-[repeating-linear-gradient(180deg,rgba(255,255,255,0.2)_0_14px,transparent_14px_28px)]";

// ponytail: physical `right` because the app is RTL-only; one segment per row so
// junctions sit at each deck without measuring. The first segment reaches 34px up to
// the skyline road (main's top padding sits 34px below the road's bottom edge).
export function AccessRoadRow({
  first = false,
  last = false,
  junction,
  children,
}: {
  first?: boolean;
  last?: boolean;
  junction: "quay" | "pier" | null;
  children: React.ReactNode;
}) {
  return (
    <div className="relative pr-9 sm:pr-12">
      {children}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute right-0 w-7 border-x border-white/[0.06] bg-[#151922] sm:w-9 ${
          first ? "-top-[34px]" : "top-0"
        } ${last ? "bottom-0 rounded-b-lg" : "-bottom-5 sm:-bottom-8"}`}
      >
        <div className={`absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 ${ROAD_LANE}`} />
        {first && <div className="absolute inset-x-0 top-0 h-[6px] quay-hazard opacity-70" />}
        {junction && (
          <div
            className={`absolute right-full w-2 bg-[#151922] sm:w-3 ${
              junction === "quay" ? "bottom-2 h-9" : "bottom-4 h-8"
            }`}
          >
            <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-[rgba(255,255,255,0.2)]" />
          </div>
        )}
      </div>
    </div>
  );
}

/** Parcel cart cruising down the access road; sits over the whole column of rows. */
export function AccessRoadCart() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute -top-[34px] bottom-0 right-0 w-7 sm:w-9">
      <div className="access-cart absolute left-1/2 top-0 -translate-x-1/2">
        <div className="rotate-90">
          <Forklift className="h-6 w-8" load="#4FB6A0" />
        </div>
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
/* Pier: ships moor along a deck with its own road and gantry cranes   */
/* ------------------------------------------------------------------ */

export const PIER_BUILD_SECONDS = 2.6;

export function Pier({ building, children }: { building: boolean; children: React.ReactNode }) {
  const step = (delay: number, duration = 0.5) =>
    building ? { delay, duration, ease: EASE_OUT } : { duration: 0 };
  return (
    <div className="relative pb-24">
      {children}
      <div aria-hidden="true" dir="ltr" className="pointer-events-none absolute inset-x-0 bottom-0 h-16">
        <motion.div
          className="absolute inset-0 rounded-xl bg-[#171b23] shadow-[0_18px_40px_-20px_rgba(0,0,0,0.9)]"
          style={{ transformOrigin: "0% 50%" }}
          initial={building ? { scaleX: 0 } : false}
          animate={{ scaleX: 1 }}
          transition={step(0.3, 1.2)}
        >
          <div className="quay-hazard h-2 rounded-t-xl" />
          <div className="absolute inset-x-3 top-4 h-8 rounded bg-[#151922]">
            <motion.div
              className="absolute inset-x-2 top-[15px] h-[2px] bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.2)_0_18px,transparent_18px_36px)]"
              style={{ transformOrigin: "0% 50%" }}
              initial={building ? { scaleX: 0 } : false}
              animate={{ scaleX: 1 }}
              transition={step(1.5)}
            />
          </div>
        </motion.div>
        <div className="absolute inset-x-6 -bottom-2 flex justify-between">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="h-3 w-4 rounded-b-md bg-[#2a303c]" />
          ))}
        </div>
        {[0, 1].map((i) => (
          <motion.div
            key={i}
            className={`absolute bottom-2 hidden h-[88px] w-[96px] sm:block ${i ? "right-4" : "left-4"}`}
            style={{ transformOrigin: "50% 100%" }}
            initial={building ? { scaleY: 0 } : false}
            animate={{ scaleY: 1 }}
            transition={step(1.9)}
          >
            <GantryCrane className="relative h-full w-full" />
          </motion.div>
        ))}
        {building && (
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 1 }}
            animate={{ opacity: [1, 1, 0] }}
            transition={{ duration: PIER_BUILD_SECONDS, times: [0, 0.85, 1] }}
          >
            {/* Construction crew: cones along the deck edge and a mobile crane dropping deck slabs */}
            {[12, 30, 50, 70, 88].map((left, i) => (
              <motion.span
                key={left}
                className="absolute -top-3 h-0 w-0 border-x-[5px] border-b-[11px] border-x-transparent border-b-[#F96928]"
                style={{ left: `${left}%` }}
                initial={{ y: -14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: i * 0.06, duration: 0.25 }}
              />
            ))}
            <motion.div
              className="absolute bottom-4 h-16 w-14"
              initial={{ left: "2%" }}
              animate={{ left: "80%" }}
              transition={{ delay: 0.3, duration: 1.2, ease: "linear" }}
            >
              <span className="absolute bottom-0 left-0 h-16 w-1.5 bg-[#DBFA38]/80" />
              <span className="absolute left-0 top-0 h-1.5 w-14 bg-[#DBFA38]/80" />
              <span className="absolute right-4 top-1.5 h-8 w-px bg-white/60" />
              <motion.span
                className="absolute right-0 top-9 h-3 w-9 rounded-sm bg-[#8b93a3]"
                animate={{ y: [-22, 14] }}
                transition={{ duration: 0.4, repeat: 2, repeatDelay: 0.02, delay: 0.3, ease: "easeIn" }}
              />
            </motion.div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Forklift run: drives a parcel to a unit, sets it down, backs away   */
/* ------------------------------------------------------------------ */

export interface ForkliftTrip {
  key: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
  color: string;
}

export function ForkliftRun({
  trip,
  onDeliver,
  onDone,
}: {
  trip: ForkliftTrip;
  onDeliver: () => void;
  onDone: () => void;
}) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const body = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(true);
  const deliver = useEffectEvent(onDeliver);
  const finish = useEffectEvent(onDone);
  const goingLeft = trip.to.x < trip.from.x;

  useEffect(() => {
    let live = true;
    const el = body.current;
    if (!el) return;
    const dist = Math.hypot(trip.to.x - trip.from.x, trip.to.y - trip.from.y);
    const dir = goingLeft ? -1 : 1;
    const stopX = trip.to.x - 24;
    const stopY = trip.to.y - 20;
    // Leaves the way it came, driving forward after a three-point turn
    const exitX = goingLeft ? window.innerWidth + 60 : -120;
    void (async () => {
      await animate(
        scope.current,
        { x: stopX, y: stopY },
        { duration: Math.min(1.6, Math.max(0.6, dist / 650)), ease: [0.35, 0, 0.2, 1] }
      );
      if (!live) return;
      // Brake: nose dips onto the forks, settles back
      await animate(el, { rotate: [0, dir * 3, 0] }, { duration: 0.3, ease: "easeOut" });
      if (!live) return;
      setLoaded(false);
      deliver();
      // Reverse ~44px on an arc, tail swinging out
      await Promise.all([
        animate(scope.current, { x: stopX - dir * 44, y: stopY + 14 }, { duration: 0.55, ease: "easeInOut", delay: 0.1 }),
        animate(el, { rotate: -dir * 7 }, { duration: 0.55, ease: "easeInOut", delay: 0.1 }),
      ]);
      if (!live) return;
      // Pivot to face the way out
      await animate(el, { rotateY: 180, rotate: 0 }, { duration: 0.45, ease: "easeInOut" });
      if (!live) return;
      await animate(
        scope.current,
        { x: exitX },
        { duration: Math.min(1.4, 0.5 + Math.abs(exitX - stopX) / 1200), ease: "easeIn" }
      );
      if (live) finish();
    })();
    return () => {
      live = false;
    };
  }, [animate, scope, trip, goingLeft]);

  return (
    <motion.div
      ref={scope}
      aria-hidden="true"
      dir="ltr"
      className="pointer-events-none fixed left-0 top-0 z-[130]"
      style={{ perspective: 400 }}
      initial={{ x: trip.from.x - 24, y: trip.from.y - 20 }}
    >
      <div ref={body} style={{ transformOrigin: "50% 80%" }}>
      <div className={goingLeft ? "-scale-x-100" : undefined}>
        <div className="forklift-bump">
          <Forklift
            className="h-10 w-12 drop-shadow-[0_6px_6px_rgba(0,0,0,0.6)]"
            load={loaded ? trip.color : undefined}
          />
        </div>
      </div>
      </div>
    </motion.div>
  );
}
