"use client";

import { useSyncExternalStore } from "react";

/**
 * Harbor scene size. "full" shows the horizon, crane and road; "compact" keeps only the road.
 * First visit on a wide screen shows the full scene; after that, and on phones, it starts compact
 * so the cargo gets the space. An explicit choice from the header toggle always wins.
 */
export type SceneMode = "full" | "compact";

const KEY = "dock:scene";
const SEEN_KEY = "dock:scene-seen";
const listeners = new Set<() => void>();
let cached: SceneMode | null = null;

function read(): SceneMode {
  if (cached) return cached;
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "full" || saved === "compact") return (cached = saved);
    const phone = window.matchMedia("(width < 640px)").matches;
    const seen = window.localStorage.getItem(SEEN_KEY) === "1";
    window.localStorage.setItem(SEEN_KEY, "1");
    cached = phone || seen ? "compact" : "full";
  } catch {
    cached = "compact";
  }
  return cached;
}

export function setSceneMode(mode: SceneMode) {
  cached = mode;
  try {
    window.localStorage.setItem(KEY, mode);
  } catch {
    // Private mode: keep it for this session only
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useSceneMode(): SceneMode {
  return useSyncExternalStore(subscribe, read, () => "compact");
}
