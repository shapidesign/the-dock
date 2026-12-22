"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Shuffle } from "lucide-react";
import { collectWashTiles, shuffleTiles } from "@/lib/wash-tiles";
import type { CargoItem } from "@/lib/types";

export function WashDeck({
  items,
  cloudError,
  suspendKeys,
  onOpenItem,
}: {
  items: CargoItem[];
  cloudError: string | null;
  suspendKeys: boolean;
  onOpenItem: (id: string) => void;
}) {
  // Only mounts after sign-in on the client, so a time-based seed cannot cause a hydration mismatch.
  const [seed, setSeed] = useState(() => Date.now());
  const [broken, setBroken] = useState<Set<string>>(() => new Set());
  const pool = useMemo(() => collectWashTiles(items), [items]);
  const tiles = useMemo(
    () => shuffleTiles(pool, seed).filter((tile) => !broken.has(tile.src)),
    [broken, pool, seed]
  );

  const reshuffle = () => {
    setBroken(new Set());
    setSeed(Date.now());
  };

  useEffect(() => {
    if (suspendKeys) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key !== "r" && e.key !== "R" && e.key !== "ר") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      e.preventDefault();
      setBroken(new Set());
      setSeed(Date.now());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [suspendKeys]);

  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-[var(--harbor-bg)] pt-[calc(60px+env(safe-area-inset-top))]">
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-[#080c14]/96 px-3 py-2 backdrop-blur-md sm:px-4">
        <p className="text-sm font-bold text-[var(--harbor-ink-secondary)]">
          <span className="tabular-nums text-[var(--harbor-ink)]">{tiles.length}</span> תמונות
        </p>
        <button
          type="button"
          onClick={reshuffle}
          title="ערבב (R)"
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--signal-buoy)] px-3.5 text-sm font-extrabold text-[#090A0C] cursor-pointer hover:brightness-105 active:scale-[0.98]"
        >
          <Shuffle className="h-4 w-4" />
          ערבב
        </button>
      </div>

      {cloudError && (
        <p role="alert" className="mx-3 mb-3 rounded-xl bg-[var(--status-danger)]/15 px-4 py-3 text-sm font-semibold">
          אין גישה למסד הנתונים: <bdi dir="ltr">{cloudError}</bdi>
        </p>
      )}

      {tiles.length === 0 ? (
        <p className="px-6 py-24 text-center text-sm font-semibold text-[var(--harbor-ink-muted)]">
          אין תמונות לשטיפה. פרוק תמונות לנמל וחזור לכאן.
        </p>
      ) : (
        <div className="columns-2 gap-x-2 px-2 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:columns-3 sm:px-3 lg:columns-4">
          {tiles.map((tile, index) => (
            <button
              key={tile.key}
              type="button"
              onClick={() => onOpenItem(tile.itemId)}
              aria-label={tile.title}
              className="group relative mb-2 block w-full cursor-pointer break-inside-avoid overflow-hidden rounded-lg bg-[var(--harbor-berth)]"
            >
              <img
                src={tile.src}
                alt=""
                width={tile.w ?? undefined}
                height={tile.h ?? undefined}
                loading={index < 10 ? "eager" : "lazy"}
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setBroken((prev) => new Set(prev).add(tile.src))}
                className="block h-auto w-full"
              />
              <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2.5 pt-8 pb-2 text-start text-xs font-bold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                <bdi className="line-clamp-2">{tile.title}</bdi>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
