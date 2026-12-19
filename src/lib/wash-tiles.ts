import { cargoImageThumbUrl, getCargoImages } from "./image-processing.ts";
import type { CargoItem } from "./types.ts";

export interface WashTile {
  key: string;
  itemId: string;
  src: string;
  title: string;
  w: number | null;
  h: number | null;
}

/** Every visual on a cargo item, one tile per distinct image. */
export function collectWashTiles(items: readonly CargoItem[]): WashTile[] {
  const tiles: WashTile[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    if (item.kind === "file") continue;
    const title = item.title || item.fileName || "תמונה";
    for (const img of getCargoImages(item)) {
      const src = cargoImageThumbUrl(img);
      if (!src || seen.has(src)) continue;
      seen.add(src);
      tiles.push({
        key: `${item.id}:${img.id}`,
        itemId: item.id,
        src,
        title,
        w: img.width,
        h: img.height,
      });
    }
  }
  return tiles;
}

/** Stable Fisher–Yates. Same seed, same order. */
export function shuffleTiles<T>(list: readonly T[], seed: number): T[] {
  const out = list.slice();
  let s = seed >>> 0 || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
