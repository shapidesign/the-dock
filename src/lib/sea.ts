import { useEffect, type RefObject } from "react";

/**
 * Deep-water gravity in px/s^2, picked so a 600px swell has a ~9s period.
 * Dispersion w = sqrt(g k): long swells outrun short chop, like real seas.
 */
const G = 46;

/** Wave trains (near-water wavelength px, amplitude px, oblique front skew, phase offset) */
const TRAINS = [
  { length: 640, amp: 5.2, skew: 0.32, phase: 0 },
  { length: 390, amp: 3.0, skew: -0.18, phase: 1.7 },
  { length: 220, amp: 1.7, skew: 0.5, phase: 4.1 },
  { length: 125, amp: 0.9, skew: -0.4, phase: 2.6 },
].map((w) => {
  const k = (2 * Math.PI) / w.length;
  return { ...w, k, omega: Math.sqrt(G * k) };
});

/** Water starts below the quay; surface detail shrinks toward this horizon line */
export const HORIZON = 0.08;

/** 0 at the horizon, 1 at the bottom edge: far water is smaller and its waves look shorter */
export const perspective = (yNorm: number) => 0.32 + 0.68 * Math.min(1, Math.max(0, (yNorm - HORIZON) / (1 - HORIZON)));

/**
 * Surface elevation in screen px at (x, yNorm) and time t (down is positive, like screen y).
 * Each train is shaped trochoid-like: narrow peaked crests, wide flat troughs.
 */
export function surfaceHeight(x: number, yNorm: number, t: number) {
  const p = perspective(yNorm);
  let h = 0;
  for (const w of TRAINS) {
    const theta = (w.k / p) * (x + w.skew * yNorm * 900) - w.omega * t + w.phase;
    const crest = Math.pow((1 + Math.sin(theta)) / 2, 1.7);
    h -= w.amp * p * (2 * crest - 0.8);
  }
  return h;
}

/**
 * What a floating body of width `span` feels at its center: heave (px, down positive) and
 * roll (deg), averaged over its hull so a long ship ignores chop that tosses a small one.
 */
export function surfaceAt(x: number, yNorm: number, t: number, span = 24) {
  const half = Math.max(4, span / 2);
  const left = surfaceHeight(x - half, yNorm, t);
  const mid = surfaceHeight(x, yNorm, t);
  const right = surfaceHeight(x + half, yNorm, t);
  return {
    heave: (left + 2 * mid + right) / 4,
    roll: (Math.atan2(right - left, 2 * half) * 180) / Math.PI,
  };
}

/**
 * Makes `ref` float on the painted sea at its current on-screen position.
 * Re-measures every `measureEvery` frames to avoid per-frame layout reads; use 1 for fast movers.
 */
export function useSwellRide(
  ref: RefObject<HTMLElement | null>,
  { enabled = true, gain = 1, measureEvery = 6 } = {}
) {
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let frame = 0;
    let x = 0;
    let y = 0;
    let span = 24;
    let roll = 0;
    let last = performance.now();
    const tick = (now: number) => {
      if (frame++ % measureEvery === 0) {
        const r = el.getBoundingClientRect();
        x = r.left + r.width / 2;
        y = (r.bottom - r.height * 0.15) / window.innerHeight;
        span = r.width * 0.85;
      }
      const s = surfaceAt(x, y, now / 1000, span);
      // Roll inertia: heavier (wider) hulls lag and damp the surface tilt
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      roll += (s.roll * 0.75 - roll) * Math.min(1, dt * (220 / Math.max(40, span)));
      el.style.transform = `translate3d(0, ${(s.heave * gain).toFixed(2)}px, 0) rotate(${(roll * gain).toFixed(2)}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [ref, enabled, gain, measureEvery]);
}
