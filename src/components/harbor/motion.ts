import type { Transition } from "motion/react";

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN = [0.55, 0, 0.75, 0.2] as const;

/** One source of timing for every dock mechanic. */
export const MOTION = {
  press: { type: "spring", stiffness: 520, damping: 30 },
  settle: { type: "spring", stiffness: 300, damping: 28 },
  bounce: { type: "spring", stiffness: 230, damping: 12, mass: 0.9 },
  layout: { type: "spring", stiffness: 190, damping: 28, mass: 0.9 },
  sail: { duration: 1.7, ease: [0.12, 0.9, 0.3, 1] },
  sailOut: { duration: 1.3, ease: EASE_IN },
  open: { duration: 0.55, ease: EASE_OUT, delay: 0.38 },
  close: { duration: 0.26, ease: EASE_IN },
  reveal: { duration: 0.35, ease: EASE_OUT, delay: 0.62 },
} satisfies Record<string, Transition>;

export const CLOSE_MS = 300;
export const TRUCK_SECONDS = 2.8;
/** When the truck stops at the quay, so new parcels land right after it. */
export const PARCEL_LAND_DELAY = TRUCK_SECONDS * 0.42;
export const FORKLIFT_SECONDS = 0.95;
