import type {
  AdvancedSearchFilters,
  CargoItem,
  Crate,
  Person,
  SignalColorKey,
} from "./types.ts";
import { SAME_PORT_DEG, normalizeLocationKey, resolveKnownLocation } from "./world-atlas.ts";

/**
 * Truncates text cleanly at a bilingual ` · ` boundary or word boundary without BiDi mid-word artifacts.
 */
export function truncateSmart(text: string, maxChars = 56): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= maxChars) return clean;
  const primarySegment = clean.split(" · ")[0]?.trim();
  if (primarySegment && primarySegment.length >= 12 && primarySegment.length <= maxChars) {
    return primarySegment;
  }
  const sliced = clean.slice(0, maxChars);
  const lastSpace = sliced.lastIndexOf(" ");
  const base = lastSpace >= Math.floor(maxChars * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${base.replace(/[.,;:·\-—\s]+$/u, "")}…`;
}

/** Deepest nesting index: 0 ship, 1 container, 2 crate, 3 package. */
export const MAX_CRATE_DEPTH = 3;

// One user-facing noun at every depth. Ships, containers, crates and parcels are
// only the illustration; the breadcrumb shows how deep you are.
const UNIT_NOUN = { one: "מכולה", many: "מכולות" } as const;
export const LEVEL_NOUNS = [UNIT_NOUN, UNIT_NOUN, UNIT_NOUN, UNIT_NOUN] as const;

/**
 * Hebrew count phrase: 1 → "פריט אחד", 2 → "2 פריטים".
 * Pass gender "f" for feminine nouns ("מכולה אחת").
 */
export function countLabel(n: number, one: string, many: string, gender: "m" | "f" = "m") {
  if (n === 1) return `${one} ${gender === "f" ? "אחת" : "אחד"}`;
  return `${n.toLocaleString("he-IL")} ${many}`;
}

export type UnitDestroyKind = "sink" | "smash" | "explode" | "rip";

export const UNIT_DESTROY_KINDS: readonly UnitDestroyKind[] = [
  "sink",
  "smash",
  "explode",
  "rip",
] as const;

export const UNIT_DESTROY_MS: Record<UnitDestroyKind, number> = {
  sink: 3000,
  smash: 680,
  explode: 720,
  rip: 640,
};

export function getUnitDestroyKind(depth: number): UnitDestroyKind {
  return UNIT_DESTROY_KINDS[Math.min(Math.max(0, depth), MAX_CRATE_DEPTH)];
}

/**
 * Removes `crateId` and promotes its direct child units and stowed cargo one level up
 * (`target.parentId`, or loose onto the root quay when a top-level ship is removed).
 */
export function dissolveCrate(
  crates: ReadonlyArray<Crate>,
  items: ReadonlyArray<CargoItem>,
  crateId: string,
  now = Date.now()
): {
  nextCrates: Crate[];
  nextItems: CargoItem[];
  movedCrates: Crate[];
  movedItems: CargoItem[];
} {
  const target = crates.find((c) => c.id === crateId);
  if (!target) {
    return { nextCrates: [...crates], nextItems: [...items], movedCrates: [], movedItems: [] };
  }
  const parentId = target.parentId ?? null;
  const movedCrates: Crate[] = [];
  const nextCrates: Crate[] = [];
  for (const c of crates) {
    if (c.id === crateId) continue;
    if (c.parentId === crateId) {
      const updated = { ...c, parentId, updatedAt: now };
      movedCrates.push(updated);
      nextCrates.push(updated);
    } else {
      nextCrates.push(c);
    }
  }

  const movedItems: CargoItem[] = [];
  const nextItems = items.map((item) => {
    if (!item.crateIds.includes(crateId)) return item;
    const without = item.crateIds.filter((id) => id !== crateId);
    const nextIds = parentId && !without.includes(parentId) ? [...without, parentId] : without;
    const updated = { ...item, crateIds: nextIds, updatedAt: now };
    movedItems.push(updated);
    return updated;
  });

  return { nextCrates, nextItems, movedCrates, movedItems };
}

export function getCrateDepth(crates: Crate[], crateId: string): number {
  return Math.max(0, getCratePath(crates, crateId).length - 1);
}

export function canHoldChildren(crates: Crate[], crateId: string | null): boolean {
  return crateId === null || getCrateDepth(crates, crateId) < MAX_CRATE_DEPTH;
}

const TAG_COLOR_KEYS: SignalColorKey[] = [
  "orange",
  "buoy",
  "green",
  "cobalt",
  "coral",
  "lavender",
  "blush",
  "yellow",
  "sage",
  "terracotta",
  "stone",
];

/** Lowercase, de-dupe, and drop tags the item already has. */
export function normalizeSuggestedTags(tags: string[], existing: string[] = [], limit = 6): string[] {
  const have = new Set(existing.map((t) => normalizeTag(t)).filter(Boolean));
  const out: string[] = [];
  for (const raw of tags) {
    const clean = normalizeTag(raw).replace(/\s+/g, " ");
    if (!clean || have.has(clean) || out.includes(clean)) continue;
    out.push(clean);
    if (out.length >= limit) break;
  }
  return out;
}

/** Stable color per tag text so the same tag always gets the same pill. */
export function tagColorKey(tag: string): SignalColorKey {
  let h = 2166136261;
  const t = tag.trim().toLowerCase();
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return TAG_COLOR_KEYS[Math.abs(h) % TAG_COLOR_KEYS.length];
}

/**
 * Returns `rootId` plus all nested descendant sub-crate IDs.
 */
export function getDescendantCrateIds(
  crates: Crate[],
  rootId: string
): string[] {
  const result = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const c of crates) {
      if (c.parentId && result.has(c.parentId) && !result.has(c.id)) {
        result.add(c.id);
        added = true;
      }
    }
  }
  return Array.from(result);
}

/**
 * Returns the ordered ancestor trail from top-level crate down to `crateId`.
 */
export function getCratePath(crates: Crate[], crateId: string): Crate[] {
  const byId = new Map(crates.map((c) => [c.id, c]));
  const trail: Crate[] = [];
  const visited = new Set<string>();
  let curr = byId.get(crateId);
  while (curr && !visited.has(curr.id)) {
    visited.add(curr.id);
    trail.unshift(curr);
    curr = curr.parentId ? byId.get(curr.parentId) : undefined;
  }
  return trail;
}

/**
 * Classifies pasted plain text into either a URL link or a Quote.
 */
export function classifyClipboardText(
  raw: string
): { kind: "link"; url: string } | { kind: "quote"; text: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\/\S+$/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return { kind: "link", url: parsed.toString() };
      }
    } catch {
      // Fall through to quote
    }
  }
  return { kind: "quote", text: trimmed };
}

/**
 * Builds normalized lowercase tokens for instant client & Firestore token search.
 */
export function buildSearchTokens(parts: Array<string | undefined | null>): string[] {
  const set = new Set<string>();
  for (const part of parts) {
    if (!part) continue;
    if (set.size >= 110) break;
    const words = part
      .toLowerCase()
      .replace(/[^\p{L}\p{N}#+-]+/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 2);
    for (const w of words) {
      set.add(w);
      if (set.size >= 110) break;
    }
  }
  return Array.from(set);
}

/**
 * Maps a `#RRGGBB` hex color into a coarse perceptual family for Advanced Search filtering.
 */
export function hexToColorFamily(
  hex: string
): "warm" | "yellow" | "green" | "cool" | "purple" | "mono" {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "mono";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (delta < 0.12) return "mono";

  let hue = 0;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;

  if (hue < 42 || hue >= 335) return "warm";
  if (hue < 78) return "yellow";
  if (hue < 168) return "green";
  if (hue < 255) return "cool";
  return "purple";
}

/**
 * Maps chromatic image hex swatches into bilingual color search terms (EN + HE).
 */
function hexColorSearchTerms(hex: string): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (max < 0.3 || delta / max < 0.42) return "";

  let hue = 0;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue = Math.round(hue * 60);
  if (hue < 0) hue += 360;

  if (hue <= 14 || hue >= 345) return "red אדום";
  if (hue < 42) return "orange כתום";
  if (hue < 72) return "yellow צהוב";
  if (hue < 168) return "green ירוק";
  if (hue < 255) return "blue כחול";
  if (hue < 305) return "purple סגול";
  return "pink ורוד";
}

function itemSearchHaystack(item: CargoItem): string {
  const colorTerms =
    item.kind === "image"
      ? (item.dominantColors ?? []).slice(0, 2).map(hexColorSearchTerms)
      : [];
  return [
    item.title,
    item.fileName,
    ...(item.extraImages ?? []).map((img) => img.fileName),
    item.quoteText,
    item.notes,
    item.textExcerpt,
    item.aiSummary,
    item.sourceUrl,
    item.bookMeta?.author,
    item.linkMeta?.siteName,
    item.linkMeta?.excerpt,
    item.originLocation?.label,
    item.originLocation?.country,
    item.foundLocation?.label,
    item.foundLocation?.country,
    ...item.creatorNames,
    ...item.tags,
    ...(item.suggestedTags ?? []),
    ...colorTerms,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

/**
 * Cosine similarity between two equal-dimension numeric vectors.
 */
export function cosineSimilarity(a?: number[], b?: number[]): number {
  if (!a || !b || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * ponytail: Deterministic 768d character-trigram + token feature hashing fallback
 * when offline or before GEMINI_API_KEY is configured; upgraded seamlessly to
 * `gemini-embedding-001` 768d vectors whenever the server key is present.
 */
export function deterministicFeatureVector(text: string, dims = 768): number[] {
  const vec = new Float64Array(dims);
  const normalized = text.toLowerCase().trim();
  if (!normalized) return Array.from(vec);

  const tokens = normalized.split(/[^\p{L}\p{N}]+/gu).filter(Boolean);
  for (const token of tokens) {
    // Whole-word hash
    let h = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    const idx = Math.abs(h) % dims;
    vec[idx] += 2.0;

    // Character 3-grams for fuzzy/morphological similarity
    const padded = `^${token}$`;
    for (let i = 0; i <= padded.length - 3; i++) {
      const tri = padded.slice(i, i + 3);
      let th = 2166136261;
      for (let j = 0; j < 3; j++) {
        th ^= tri.charCodeAt(j);
        th = Math.imul(th, 16777619);
      }
      vec[Math.abs(th) % dims] += 0.75;
    }
  }

  let norm = 0;
  for (let i = 0; i < dims; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  return Array.from(vec, (v) => Number((v / norm).toFixed(5)));
}

/**
 * Hybrid Visual + Semantic + Metadata Proximity Score (0..1) between two CargoItems.
 */
export function scoreCargoProximity(anchor: CargoItem, candidate: CargoItem): number {
  if (anchor.id === candidate.id) return -1;

  // 1. Vector cosine similarity (768d Gemini embedding or deterministic fallback)
  const vecScore = Math.max(
    0,
    cosineSimilarity(anchor.vectorPreview, candidate.vectorPreview)
  );

  // 2. Shared personal tags Jaccard
  const anchorTags = new Set(anchor.tags.map((t) => t.toLowerCase()));
  const candTags = candidate.tags.map((t) => t.toLowerCase());
  let sharedTags = 0;
  for (const t of candTags) if (anchorTags.has(t)) sharedTags++;
  const tagUnion = new Set([...anchorTags, ...candTags]).size || 1;
  const tagScore = sharedTags / tagUnion;

  // 3. Shared Creator / Designer
  const anchorCreators = new Set(anchor.creatorNames.map((c) => c.toLowerCase()));
  const sharedCreator = candidate.creatorNames.some((c) =>
    anchorCreators.has(c.toLowerCase())
  )
    ? 1
    : 0;

  // 4. Shared Crate
  const anchorCrates = new Set(anchor.crateIds);
  const sharedCrate = candidate.crateIds.some((id) => anchorCrates.has(id))
    ? 1
    : 0;

  // 5. Dominant Color Family overlap
  const anchorFamilies = new Set(
    (anchor.dominantColors ?? []).map(hexToColorFamily)
  );
  const sharedColor = (candidate.dominantColors ?? []).some((hex) =>
    anchorFamilies.has(hexToColorFamily(hex))
  )
    ? 1
    : 0;

  // 6. Shared Port / Location (origin or discovery)
  const anchorLocs = [anchor.originLocation?.label, anchor.foundLocation?.label]
    .filter((v): v is string => Boolean(v))
    .map(normalizeLocationKey);
  const candLocs = [candidate.originLocation?.label, candidate.foundLocation?.label]
    .filter((v): v is string => Boolean(v))
    .map(normalizeLocationKey);
  const sharedLocation =
    anchorLocs.length > 0 && candLocs.some((l) => anchorLocs.includes(l)) ? 1 : 0;

  return (
    vecScore * 0.5 +
    tagScore * 0.21 +
    sharedCreator * 0.13 +
    sharedCrate * 0.06 +
    sharedLocation * 0.05 +
    sharedColor * 0.05
  );
}

/**
 * Evaluates Quick Search + Advanced Filters + Proximity Ranking in one pass.
 */
export function filterAndRankCargo(
  items: CargoItem[],
  crates: Crate[],
  filters: AdvancedSearchFilters,
  queryVector?: number[]
): CargoItem[] {
  const allowedCrateIds = filters.crateId
    ? new Set(
        filters.includeSubcrates
          ? getDescendantCrateIds(crates, filters.crateId)
          : [filters.crateId]
      )
    : null;

  const minCreatedAt =
    filters.dateRange === "all"
      ? 0
      : filters.dateRange === "7d"
      ? Date.now() - 7 * 86_400_000
      : filters.dateRange === "30d"
      ? Date.now() - 30 * 86_400_000
      : Date.now() - 90 * 86_400_000;

  const anchor = filters.proximityAnchorId
    ? items.find((i) => i.id === filters.proximityAnchorId) ?? null
    : null;

  const qLower = filters.query.trim().toLowerCase();
  const qTerms = qLower.split(/\s+/).filter(Boolean);

  const filtered = items.filter((item) => {
    if (anchor && item.id === anchor.id) return false;

    if (filters.kinds.length > 0 && !filters.kinds.includes(item.kind)) {
      return false;
    }

    if (allowedCrateIds) {
      if (filters.crateId === "__unsorted__") {
        if (item.crateIds.length > 0) return false;
      } else if (!item.crateIds.some((id) => allowedCrateIds.has(id))) {
        return false;
      }
    }

    if (filters.creatorName) {
      const target = filters.creatorName.toLowerCase();
      if (!item.creatorNames.some((c) => c.toLowerCase() === target)) {
        return false;
      }
    }

    if (filters.location) {
      const targetNorm = normalizeLocationKey(filters.location);
      const targetHead = normalizeLocationKey(filters.location.split(",")[0] ?? filters.location);
      const targetGeo = resolveKnownLocation(filters.location);
      const itemLocs = [item.originLocation, item.foundLocation].filter(
        (loc): loc is NonNullable<CargoItem["originLocation"]> => Boolean(loc?.label)
      );
      const matched = itemLocs.some((loc) => {
        const labelNorm = normalizeLocationKey(loc.label);
        const countryNorm = loc.country ? normalizeLocationKey(loc.country) : "";
        if (
          labelNorm === targetNorm ||
          labelNorm.includes(targetNorm) ||
          (targetHead.length >= 2 && (labelNorm.includes(targetHead) || countryNorm === targetHead))
        ) {
          return true;
        }
        if (
          targetGeo &&
          typeof targetGeo.lat === "number" &&
          typeof targetGeo.lng === "number" &&
          typeof loc.lat === "number" &&
          typeof loc.lng === "number"
        ) {
          return (
            Math.abs(targetGeo.lat - loc.lat) <= SAME_PORT_DEG &&
            Math.abs(targetGeo.lng - loc.lng) <= SAME_PORT_DEG
          );
        }
        return false;
      });
      if (!matched) return false;
    }

    if (filters.tags.length > 0) {
      const itemTagSet = new Set(item.tags.map((t) => t.toLowerCase()));
      if (filters.tagMatchMode === "all") {
        if (!filters.tags.every((t) => itemTagSet.has(t.toLowerCase()))) {
          return false;
        }
      } else {
        if (!filters.tags.some((t) => itemTagSet.has(t.toLowerCase()))) {
          return false;
        }
      }
    }

    if (filters.colorFamily) {
      const families = (item.dominantColors ?? []).map(hexToColorFamily);
      if (!families.includes(filters.colorFamily as ReturnType<typeof hexToColorFamily>)) {
        return false;
      }
    }

    if (minCreatedAt > 0 && item.createdAt < minCreatedAt) {
      return false;
    }

    // If non-semantic keyword search, require keyword match; in semanticMode, rank all by proximity + keyword boost
    if (qTerms.length > 0 && !filters.semanticMode && !anchor) {
      const haystack = itemSearchHaystack(item);
      if (!qTerms.every((term) => haystack.includes(term))) {
        return false;
      }
    }

    return true;
  });

  if (anchor) {
    return filtered
      .map((item) => ({ item, score: scoreCargoProximity(anchor, item) }))
      .filter((entry) => entry.score > 0.04)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.item);
  }

  if (filters.semanticMode && qTerms.length > 0) {
    const qVec = queryVector ?? deterministicFeatureVector(qLower);
    return filtered
      .map((item) => {
        const haystack = itemSearchHaystack(item);
        const lexicalHits = qTerms.filter((t) => haystack.includes(t)).length;
        const lexicalBoost = (lexicalHits / qTerms.length) * 0.35;
        const itemVec =
          item.vectorPreview ?? deterministicFeatureVector(haystack);
        const sim = cosineSimilarity(qVec, itemVec);
        return { item, score: sim + lexicalBoost };
      })
      .filter((entry) => entry.score > 0.08)
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.item);
  }

  return [...filtered].sort((a, b) => b.createdAt - a.createdAt);
}

const FILE_TONES: Array<[RegExp, string]> = [
  [/^(pdf)$/, "#FF6B5E"],
  [/^(docx?|pages|rtf|odt)$/, "#6E9BFF"],
  [/^(md|markdown|txt)$/, "#DBFA38"],
  [/^(xlsx?|csv|tsv|numbers|ods)$/, "#3DD68C"],
  [/^(pptx?|key|odp)$/, "#F96928"],
  [/^(mp4|mov|webm|mkv|avi|m4v)$/, "#C6BAFF"],
  [/^(mp3|wav|m4a|aac|flac|ogg)$/, "#FFB547"],
];

/** Short extension label + card color for non-image files. */
export function fileBadge(item: { fileName?: string | null; mimeType?: string | null }): { ext: string; color: string } {
  const fromName = item.fileName?.includes(".") ? item.fileName.split(".").pop() : "";
  const ext = (fromName || item.mimeType?.split("/").pop() || "file").toLowerCase().slice(0, 5);
  return { ext, color: FILE_TONES.find(([re]) => re.test(ext))?.[1] ?? "#9AA3B2" };
}

/* ------------------------------------------------------------------ */
/* Used-tag suggestions & contextual catalog ranking                   */
/* ------------------------------------------------------------------ */

export function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase().replace(/^#+/, "");
}

export interface SuggestedTag {
  tag: string;
  count: number;
  contextual: boolean;
  ai?: boolean;
}

/**
 * Ranks previously used tags across cargo items and crew members, boosting tags
 * already used in the active crate(s) or by the selected creator(s), and filtering
 * live as the user types.
 */
export function rankSuggestedTags(opts: {
  items: ReadonlyArray<
    Pick<CargoItem, "tags" | "crateIds" | "creatorNames"> & Partial<Pick<CargoItem, "id" | "vectorPreview">>
  >;
  people?: ReadonlyArray<Pick<Person, "tags" | "crateIds" | "name">>;
  selectedTags: ReadonlyArray<string>;
  query?: string;
  crateIds?: ReadonlyArray<string>;
  creatorNames?: ReadonlyArray<string>;
  /** Title / notes / summary of the item being tagged; tags that appear in it rank high */
  text?: string;
  /** Embedding of the item being tagged; tags of its nearest neighbours rank high */
  vector?: number[];
  /** Skip this item (the one being tagged) when scanning the catalog */
  selfId?: string;
  /** AI suggestions for this item; always shown first, even if new to the catalog */
  aiTags?: ReadonlyArray<string>;
  limit?: number;
}): SuggestedTag[] {
  const excluded = new Set(opts.selectedTags.map(normalizeTag).filter(Boolean));
  const crateSet = new Set(opts.crateIds ?? []);
  const creatorSet = new Set((opts.creatorNames ?? []).map((n) => n.trim().toLowerCase()).filter(Boolean));
  const q = normalizeTag(opts.query ?? "");
  const text = (opts.text ?? "").toLowerCase();
  const limit = opts.limit ?? 10;

  const stats = new Map<string, { count: number; score: number; contextual: boolean; ai: boolean }>();
  const bump = (rawTag: string, weight: number, contextual: boolean, counts = true) => {
    const tag = normalizeTag(rawTag);
    if (!tag || excluded.has(tag)) return;
    if (q && !tag.includes(q)) return;
    const prev = stats.get(tag) ?? { count: 0, score: 0, contextual: false, ai: false };
    if (counts) prev.count += 1;
    prev.score += weight;
    if (contextual) prev.contextual = true;
    stats.set(tag, prev);
  };

  // ponytail: O(n) cosine scan over the client catalog; fine for a few thousand items.
  const sims = new Map<number, number>();
  if (opts.vector?.length) {
    opts.items
      .map((item, i) => [i, item.id !== opts.selfId ? cosineSimilarity(opts.vector, item.vectorPreview) : 0] as const)
      .filter(([, s]) => s > 0.35)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .forEach(([i, s]) => sims.set(i, s));
  }

  opts.items.forEach((item, i) => {
    if (opts.selfId && item.id === opts.selfId) return;
    const inCrate = crateSet.size > 0 && item.crateIds.some((id) => crateSet.has(id));
    const sameCreator =
      creatorSet.size > 0 && item.creatorNames.some((n) => creatorSet.has(n.trim().toLowerCase()));
    const shared = item.tags.filter((t) => excluded.has(normalizeTag(t))).length;
    const neighbour = sims.get(i) ?? 0;
    // Frequency alone is only a tiebreaker (0.2); context carries the rank
    const weight = 0.2 + (inCrate ? 3 : 0) + (sameCreator ? 3 : 0) + shared * 2.5 + neighbour * 6;
    for (const t of item.tags) bump(t, weight, inCrate || sameCreator || shared > 0 || neighbour > 0);
  });

  for (const person of opts.people ?? []) {
    const inCrate = crateSet.size > 0 && person.crateIds.some((id) => crateSet.has(id));
    const sameCreator = creatorSet.has(person.name.trim().toLowerCase());
    for (const t of person.tags) bump(t, 0.2 + (inCrate ? 3 : 0) + (sameCreator ? 3 : 0), inCrate || sameCreator);
  }

  if (text) {
    for (const [tag, s] of stats) {
      if (tag.length > 1 && text.includes(tag)) {
        s.score += 8;
        s.contextual = true;
      }
    }
  }

  for (const t of opts.aiTags ?? []) {
    bump(t, 100, true, false);
    const s = stats.get(normalizeTag(t));
    if (s) s.ai = true;
  }

  return [...stats.entries()]
    .map(([tag, s]) => ({
      tag,
      count: s.count,
      contextual: s.contextual,
      ai: s.ai,
      rank: s.score + (q && tag.startsWith(q) ? 20 : 0) + (q && tag === q ? 40 : 0),
    }))
    .sort((a, b) => b.rank - a.rank || b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, limit)
    .map(({ tag, count, contextual, ai }) => ({ tag, count, contextual, ...(ai ? { ai } : {}) }));
}

export interface SuggestedCreator {
  name: string;
  personId?: string;
  role?: string;
  externalUrl?: string;
  wikidataId?: string;
  inRoster: boolean;
  count: number;
  contextual: boolean;
}

/**
 * Ranks previously used creator/designer names from both cargo items and the crew
 * roster, boosting names used in the active crate(s) or sharing selected tags.
 */
export function rankSuggestedCreators(opts: {
  items: ReadonlyArray<Pick<CargoItem, "creatorNames" | "crateIds" | "tags">>;
  people: ReadonlyArray<Pick<Person, "id" | "name" | "role" | "externalUrl" | "wikidataId" | "crateIds" | "tags">>;
  selectedNames: ReadonlyArray<string>;
  query?: string;
  crateIds?: ReadonlyArray<string>;
  tags?: ReadonlyArray<string>;
  excludeRoster?: boolean;
  limit?: number;
}): SuggestedCreator[] {
  const excluded = new Set(opts.selectedNames.map((n) => n.trim().toLowerCase()).filter(Boolean));
  const rosterSet = new Set(opts.people.map((p) => p.name.trim().toLowerCase()));
  const crateSet = new Set(opts.crateIds ?? []);
  const tagSet = new Set((opts.tags ?? []).map(normalizeTag).filter(Boolean));
  const q = (opts.query ?? "").trim().toLowerCase();
  const limit = opts.limit ?? 8;

  const entries = new Map<
    string,
    SuggestedCreator & { score: number }
  >();

  for (const p of opts.people) {
    const key = p.name.trim().toLowerCase();
    if (!key || excluded.has(key) || opts.excludeRoster) continue;
    if (q && !key.includes(q)) continue;
    const inCrate = crateSet.size > 0 && p.crateIds.some((id) => crateSet.has(id));
    const hasTag = tagSet.size > 0 && p.tags.some((t) => tagSet.has(normalizeTag(t)));
    entries.set(key, {
      name: p.name.trim(),
      personId: p.id,
      role: p.role,
      externalUrl: p.externalUrl ?? undefined,
      wikidataId: p.wikidataId ?? undefined,
      inRoster: true,
      count: 0,
      contextual: inCrate || hasTag,
      score: 1.5 + (inCrate ? 3.5 : 0) + (hasTag ? 2.5 : 0),
    });
  }

  for (const item of opts.items) {
    const inCrate = crateSet.size > 0 && item.crateIds.some((id) => crateSet.has(id));
    const hasTag = tagSet.size > 0 && item.tags.some((t) => tagSet.has(normalizeTag(t)));
    for (const rawName of item.creatorNames) {
      const clean = rawName.trim();
      const key = clean.toLowerCase();
      if (!key || excluded.has(key)) continue;
      if (opts.excludeRoster && rosterSet.has(key)) continue;
      if (q && !key.includes(q)) continue;
      const cur = entries.get(key) ?? {
        name: clean,
        inRoster: false,
        count: 0,
        contextual: false,
        score: 0,
      };
      cur.count += 1;
      cur.score += 1 + (inCrate ? 3.5 : 0) + (hasTag ? 2.5 : 0);
      if (inCrate || hasTag) cur.contextual = true;
      entries.set(key, cur);
    }
  }

  return [...entries.entries()]
    .map(([key, e]) => ({
      ...e,
      rank: e.score + (q && key.startsWith(q) ? 20 : 0) + (q && key === q ? 40 : 0),
    }))
    .sort((a, b) => b.rank - a.rank || b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map(({ rank: _rank, score: _score, ...rest }) => rest);
}

/* ------------------------------------------------------------------ */
/* 1D Multi-Lane Semitrailer Car-Following & Bumper Physics            */
/* ------------------------------------------------------------------ */

export const MIN_TRUCK_GAP = 14;
export const TRUCK_COLORS = ["#F96928", "#6AB19B", "#6878F6", "#C2826B", "#DBFA38", "#E9E4D8"];
/** Rendered px per SVG viewBox unit. */
export const AMBIENT_SCALE = 0.72;
export const ARRIVAL_SCALE = 0.83;
export const TOW_VIEW_WIDTH = 96;
export const UNLOAD_SECONDS = 2.4;
const STUCK_HONK_AFTER = 4;
const TOW_DISPATCH_AFTER = 5;
/** IDM followers creep (~7px/s) behind a stopped leader instead of reaching 0 */
const STUCK_SPEED = 10;
const HOOK_SECONDS = 1.2;
/** Seconds to steer fully across into (or back out of) the oncoming lane */
const LANE_CHANGE_SECONDS = 0.9;
/** Chance a driver squeezes into a marginal gap and has to bail out mid-pass */
const BOTCH_CHANCE = 0.06;

export interface PassState {
  /** Truck being overtaken */
  target: string;
  phase: "out" | "alongside" | "in" | "abort";
  /** 0 = own lane, 1 = fully in the oncoming lane */
  shift: number;
  /** Started on a gap that was too short; will almost certainly abort */
  botched: boolean;
  /** Seconds the aborting driver freezes before backing out of the way */
  hold: number;
}

/** Overtakers floor it: well past their cruise, and clearly faster than whoever they're passing */
const passSpeed = (t: { desiredSpeed: number }, lead: { v: number }) =>
  Math.min(130, Math.max(t.desiredSpeed * 1.3, lead.v + 70));

/** More cargo in the harbor = busier quay road */
export const ambientTruckCount = (itemCount: number) => Math.min(10, Math.max(2, 2 + Math.floor(itemCount / 6)));

/** Semitrailer viewBox width: one 40ft box, or 2-4 20ft boxes in a row. */
export const trailerViewWidth = (boxes: number) => (boxes <= 1 ? 164 : 46 + 42 * boxes);
export const ambientLength = (boxes: number) => Math.round(trailerViewWidth(boxes) * AMBIENT_SCALE);

export interface TruckBody {
  id: string;
  /** 0 = westbound (right -> left), 1 = eastbound (left -> right) */
  lane: 0 | 1;
  kind: "ambient" | "arrival" | "tow";
  /** Container colors on the trailer, front to back */
  containers: string[];
  broken: boolean;
  /** Broken: seconds stopped (tow dispatch). Tow: hook-up countdown. */
  phaseTimer: number;
  towedBy: string | null;
  towTarget: string | null;
  towPhase: "reversing" | "hooking" | "pulling" | null;
  breakdownIn: number;
  stuckTimer: number;
  hornCooldown: number;
  /** Seconds left on the visible horn burst */
  hornFlash: number;
  /** Left edge of [x, x + length] in road coordinates (px) */
  x: number;
  length: number;
  /** Forward speed along lane direction (px/s, >= 0) */
  v: number;
  /** Longitudinal acceleration (px/s^2, < 0 when braking) */
  a: number;
  desiredSpeed: number;
  /** Chassis pitch angle (deg): negative = nose-dive under braking */
  pitchDeg: number;
  pitchVel: number;
  /** Integrated wheel rotation angle (deg) */
  wheelAngle: number;
  braking: boolean;
  /** Unloading bay x-stop for westbound cargo arrival trucks */
  stopX: number | null;
  unloadTimer: number;
  unloaded: boolean;
  /** Temporary manual brake-check timer when user taps a truck */
  brakeHoldTimer: number;
  /** Overtaking through the oncoming lane */
  passing: PassState | null;
  /** Seconds until this driver reconsiders overtaking */
  passCooldown: number;
  /** Leaves the road at the next edge instead of wrapping around */
  retiring: boolean;
  color: string;
  thumb?: string | null;
}

type TruckSeed = Pick<TruckBody, "id" | "lane" | "kind" | "x" | "length" | "v" | "desiredSpeed" | "color"> &
  Partial<TruckBody>;

function makeTruck(seed: TruckSeed): TruckBody {
  return {
    a: 0,
    pitchDeg: 0,
    pitchVel: 0,
    wheelAngle: 0,
    braking: false,
    stopX: null,
    unloadTimer: 0,
    unloaded: true,
    brakeHoldTimer: 0,
    containers: [seed.color],
    broken: false,
    phaseTimer: 0,
    towedBy: null,
    towTarget: null,
    towPhase: null,
    breakdownIn: Infinity,
    stuckTimer: 0,
    hornCooldown: 0,
    hornFlash: 0,
    passing: null,
    passCooldown: 2,
    retiring: false,
    ...seed,
  };
}

function ambient(id: string, lane: 0 | 1, x: number, v: number, desiredSpeed: number, containers: string[], breakdownIn: number) {
  return makeTruck({
    id,
    lane,
    kind: "ambient",
    x,
    length: ambientLength(containers.length),
    v,
    desiredSpeed,
    color: containers[0],
    containers,
    breakdownIn,
  });
}

function randomContainers(rand: () => number): string[] {
  const n = 2 + Math.floor(rand() * 3);
  return Array.from({ length: n }, () => TRUCK_COLORS[Math.floor(rand() * TRUCK_COLORS.length)]);
}

export function createAmbientTrucks(roadWidth: number): TruckBody[] {
  const w = Math.max(480, roadWidth);
  // Deterministic so the server render matches the first client render
  return [
    ambient("amb-w-1", 0, w * 0.24, 52, 58, ["#F96928", "#E9E4D8"], 20),
    ambient("amb-w-2", 0, w * 0.78 + 140, 44, 46, ["#6AB19B", "#C2826B", "#6878F6"], 45),
    ambient("amb-e-1", 1, w * 0.62, 46, 50, ["#6878F6", "#DBFA38", "#F96928", "#6AB19B"], 60),
    ambient("amb-e-2", 1, w * 0.08 - 140, 54, 62, ["#C2826B", "#E9E4D8"], 90),
  ];
}

let fleetSeq = 0;

/**
 * Grows or shrinks the ambient fleet toward `target`. New trucks join behind the tail of
 * the emptier lane; extras are flagged to leave at the next road edge rather than vanish.
 */
export function setAmbientTarget(
  trucks: ReadonlyArray<TruckBody>,
  target: number,
  roadWidth: number,
  rand: () => number = Math.random
): TruckBody[] {
  const w = Math.max(480, roadWidth);
  const next = trucks.map((t) => ({ ...t }));
  const fleet = next.filter((t) => t.kind === "ambient");
  const active = fleet.filter((t) => !t.retiring);
  for (const t of active.slice(target)) t.retiring = true;
  let missing = target - active.length;
  for (const t of fleet) {
    if (missing <= 0) break;
    if (t.retiring) {
      t.retiring = false;
      missing--;
    }
  }
  for (let n = 0; n < missing; n++) {
    const inLane = (l: 0 | 1) => next.filter((t) => t.lane === l && !t.retiring).length;
    const lane: 0 | 1 = inLane(0) <= inLane(1) ? 0 : 1;
    const containers = randomContainers(rand);
    const length = ambientLength(containers.length);
    const same = next.filter((t) => t.lane === lane);
    const x =
      lane === 0
        ? Math.max(w + 48, ...same.map((o) => o.x + o.length + 96))
        : Math.min(-length - 48, ...same.map((o) => o.x - length - 96));
    const desiredSpeed = 44 + rand() * 22;
    next.push(
      ambient(`amb-x${++fleetSeq}`, lane, x, desiredSpeed * 0.9, desiredSpeed, containers, 30 + rand() * 50)
    );
  }
  return next;
}

/**
 * Spawns a heavy arriving cargo semitrailer on the westbound lane strictly behind
 * all existing westbound traffic so simultaneous arrivals queue cleanly without overlap.
 */
export function enqueueArrivalTruck(
  trucks: ReadonlyArray<TruckBody>,
  arrival: { key: string; color: string; thumb?: string | null },
  roadWidth: number
): TruckBody[] {
  if (trucks.some((t) => t.id === arrival.key)) return [...trucks];
  const w = Math.max(480, roadWidth);
  const length = Math.round(trailerViewWidth(1) * ARRIVAL_SCALE);
  const maxRear = trucks
    .filter((t) => t.lane === 0)
    .reduce((max, t) => Math.max(max, t.x + t.length + MIN_TRUCK_GAP + 28), w + 36);
  const stopX = Math.max(96, Math.min(w - length - 72, Math.round(w * 0.44 - length * 0.5)));

  return [
    ...trucks,
    makeTruck({
      id: arrival.key,
      lane: 0,
      kind: "arrival",
      x: maxRear,
      length,
      v: 96,
      desiredSpeed: 118,
      stopX,
      unloadTimer: UNLOAD_SECONDS,
      unloaded: false,
      color: arrival.color,
      thumb: arrival.thumb ?? null,
    }),
  ];
}

/**
 * ponytail: 1D Intelligent-Driver car-following + hard bumper non-penetration + damped
 * pitch spring. O(n^2) per step (n <= ~14 trucks). Overtaking is a lateral `shift` into the
 * oncoming lane with head-on gaps, not true 2D; free 2D steering would need OBB impulse resolution.
 */
export interface TrafficStep {
  trucks: TruckBody[];
  doneArrivalIds: string[];
  honkIds: string[];
  /** A truck entered, left, or re-entered with a new trailer */
  rosterChanged: boolean;
}

export function stepTruckTraffic(
  prev: ReadonlyArray<TruckBody>,
  rawDt: number,
  roadWidth: number,
  rand: () => number = Math.random
): TrafficStep {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt === 0) return { trucks: [...prev], doneArrivalIds: [], honkIds: [], rosterChanged: false };

  const w = Math.max(480, roadWidth);
  const next = prev.map((t) => ({ ...t }));
  const byId = new Map(next.map((t) => [t.id, t]));
  const doneArrivalIds: string[] = [];
  const honkIds: string[] = [];
  const removeIds = new Set<string>();
  const spawned: TruckBody[] = [];
  let anyBroken = next.some((t) => t.broken);
  let rewrapped = false;
  // A tow still backing up or hooking on owns its lane until it starts pulling away
  const towBusy = (lane: 0 | 1) => next.some((t) => t.kind === "tow" && t.lane === lane && t.towPhase !== "pulling");
  /** Clear road from t's front bumper to o's nearest edge along t's direction (works head-on too) */
  const gapAhead = (t: TruckBody, o: TruckBody) => (t.lane === 0 ? t.x - (o.x + o.length) : o.x - (t.x + t.length));
  const inOtherLane = (t: TruckBody, over = 0.5) => (t.passing?.shift ?? 0) > over;

  for (const lane of [0, 1] as const) {
    const dir = lane === 0 ? -1 : 1;
    // Sort front-to-back along travel direction: leader first, followers behind.
    const line = next
      .filter((t) => t.lane === lane)
      .sort((a, b) => (lane === 0 ? a.x - b.x : b.x - a.x));
    /** No truck still in this lane overlaps t (with bumper margins) */
    const slotFree = (t: TruckBody) =>
      line.every((c) => c === t || inOtherLane(c) || gapAhead(t, c) >= MIN_TRUCK_GAP || gapAhead(c, t) >= MIN_TRUCK_GAP);

    for (let i = 0; i < line.length; i++) {
      const t = line[i];
      const p = t.passing;
      // Leader in this lane, ignoring trucks out in the other lane beside us (and, mid-pass, the truck we're passing)
      let lead: TruckBody | null = null;
      for (let j = i - 1; j >= 0; j--) {
        const c = line[j];
        const g = gapAhead(t, c);
        if (inOtherLane(c) && g < 0) continue;
        if (p && (g < 0 || (p.phase !== "abort" && c.id === p.target))) continue;
        lead = c;
        break;
      }
      // Head-on: an overtaker in our lane, or (while we overtake) oncoming traffic
      let head: TruckBody | null = null;
      let headGap = Infinity;
      const outThere = inOtherLane(t, 0.3);
      for (const o of next) {
        if (o.lane === lane || (outThere ? inOtherLane(o) : !inOtherLane(o, 0.3))) continue;
        const g = gapAhead(t, o);
        if (g > -8 && g < headGap) {
          headGap = g;
          head = o;
        }
      }

      if (t.brakeHoldTimer > 0) {
        t.brakeHoldTimer = Math.max(0, t.brakeHoldTimer - dt);
      }
      t.hornFlash = Math.max(0, t.hornFlash - dt);

      // Random breakdown: one at a time, only while fully on screen
      if (t.kind === "ambient" && !t.broken && !p) {
        t.breakdownIn -= dt;
        if (t.breakdownIn <= 0) {
          if (!anyBroken && t.x > 0 && t.x + t.length < w) {
            t.broken = true;
            t.phaseTimer = 0;
            anyBroken = true;
          } else {
            t.breakdownIn = 5 + rand() * 10;
          }
        }
      }

      // Being towed: rigidly hitched behind the tow truck
      const tow = t.towedBy ? byId.get(t.towedBy) : undefined;
      if (tow) {
        t.x = lane === 0 ? tow.x + tow.length + MIN_TRUCK_GAP : tow.x - t.length - MIN_TRUCK_GAP;
        t.v = tow.v;
        t.a = tow.a;
        t.braking = tow.braking;
        t.wheelAngle = (t.wheelAngle + t.v * dt * 9.5) % 360;
        continue;
      }

      // Tow truck backs up to the broken truck from the clear road ahead of it, then hooks on
      if (t.kind === "tow" && t.towPhase !== "pulling") {
        const target = t.towTarget ? byId.get(t.towTarget) : undefined;
        if (!target) {
          t.towPhase = "pulling";
        } else if (t.towPhase === "reversing" && next.some((o) => o.passing)) {
          // Reversing tow waits for any overtake to finish rather than backing into it
          t.v = 0;
          t.braking = true;
          continue;
        } else if (t.towPhase === "reversing") {
          const gap = lane === 0 ? target.x - (t.x + t.length) : t.x - (target.x + target.length);
          const room = Math.max(0, gap - MIN_TRUCK_GAP);
          const step = Math.min(room, Math.min(120, Math.sqrt(2 * 140 * room)) * dt);
          t.x -= dir * step;
          t.v = 0;
          t.a = 0;
          t.braking = false;
          t.wheelAngle = (t.wheelAngle - step * 9.5 + 360) % 360;
          if (room < 0.5) {
            t.towPhase = "hooking";
            t.phaseTimer = HOOK_SECONDS;
            target.towedBy = t.id;
          }
          continue;
        } else {
          t.phaseTimer -= dt;
          t.v = 0;
          t.braking = true;
          if (t.phaseTimer <= 0) t.towPhase = "pulling";
          continue;
        }
      }

      // Broken and waiting: once it is the lane leader (road ahead clear), call the tow crew
      if (t.broken && t.v < 1) {
        t.phaseTimer += dt;
        if (t.phaseTimer > TOW_DISPATCH_AFTER && i === 0) {
          t.phaseTimer = -Infinity;
          const length = Math.round(TOW_VIEW_WIDTH * AMBIENT_SCALE);
          spawned.push(
            makeTruck({
              id: `tow-${t.id}-${Math.round(rand() * 1e6)}`,
              lane,
              kind: "tow",
              x: lane === 0 ? -length - 40 : w + 40,
              length,
              v: 0,
              desiredSpeed: 64,
              color: "#F5B700",
              towTarget: t.id,
              towPhase: "reversing",
            })
          );
        }
      }

      // Overtaking: steer out, run alongside, cut back in; bail out if oncoming traffic closes too fast
      const tgt = p ? byId.get(p.target) : undefined;
      let reversing = false;
      let holding = false;
      if (p) {
        if (p.phase === "out" || p.phase === "alongside") {
          if (p.phase === "out") {
            p.shift = Math.min(1, p.shift + dt / LANE_CHANGE_SECONDS);
            if (p.shift >= 1) p.phase = "alongside";
          }
          const rem = tgt ? MIN_TRUCK_GAP + 10 - gapAhead(tgt, t) : -1;
          if (rem <= 0) p.phase = "in";
          // A misjudging driver commits fully into the other lane before realizing
          else if (head && tgt && !(p.botched && p.phase === "out")) {
            const dv = Math.max(10, passSpeed(t, tgt) - tgt.v, t.v - tgt.v);
            const need = (t.v + head.v) * (rem / dv + LANE_CHANGE_SECONDS) + 40;
            // ...and only bails out once it's alarmingly close
            if (headGap < (p.botched ? need * 0.45 : need)) {
              p.phase = "abort";
              p.hold = p.botched ? 2.6 : 0.5;
            }
          }
        }
        if (p.phase === "in") {
          p.shift = Math.max(0, p.shift - dt / LANE_CHANGE_SECONDS);
          if (p.shift <= 0) {
            t.passing = null;
            t.passCooldown = 5 + rand() * 5;
          }
        } else if (p.phase === "abort") {
          if (slotFree(t) && (!tgt || gapAhead(t, tgt) >= MIN_TRUCK_GAP)) {
            p.shift = Math.max(0, p.shift - dt / LANE_CHANGE_SECONDS);
            if (p.shift <= 0) {
              t.passing = null;
              t.passCooldown = 8 + rand() * 6;
            }
          } else if (p.hold > 0) {
            p.hold -= dt;
            holding = true;
          } else if (!tgt || tgt.v < 15) {
            // Truck we tried to pass is stopped: back up to the first free slot behind the queue
            reversing = true;
            const offBehind = lane === 0 ? t.x > w + 40 : t.x + t.length < -40;
            if (offBehind) t.passing = null;
          }
        }
      } else if (t.kind === "ambient" && !t.broken && !t.towedBy && !t.retiring && lead && !towBusy(lane)) {
        t.passCooldown -= dt;
        const gap = gapAhead(t, lead);
        if (
          t.passCooldown <= 0 &&
          lead.kind !== "tow" &&
          !lead.towedBy &&
          !lead.passing &&
          lead.v < t.desiredSpeed * 0.85 &&
          gap < 140 &&
          t.x > 0 &&
          t.x + t.length < w &&
          !next.some((o) => o.passing)
        ) {
          t.passCooldown = 0.8 + rand() * 1.2;
          const passV = passSpeed(t, lead);
          const passTime =
            (t.length + lead.length + gap + 2 * MIN_TRUCK_GAP + 10) / Math.max(15, passV - lead.v) + LANE_CHANGE_SECONDS;
          // The whole manoeuvre must finish on screen, where trucks can't wrap in on top of it
          const runway = lane === 0 ? t.x : w - t.x - t.length;
          let onc = runway > passV * passTime ? Infinity : -1;
          let oncV = 0;
          for (const o of next) {
            if (o.lane === lane) continue;
            const g = gapAhead(t, o);
            // Oncoming truck right beside us: no room to pull out at all
            if (g <= MIN_TRUCK_GAP && g > -(t.length + o.length + MIN_TRUCK_GAP)) onc = -1;
            else if (g > 0 && g < onc) {
              onc = g;
              oncV = Math.max(o.v, o.desiredSpeed);
            }
          }
          const need = (passV + oncV) * passTime + 60;
          const botched = onc < need && onc > need * 0.35 && rand() < BOTCH_CHANCE;
          if (onc >= need || botched) t.passing = { target: lead.id, phase: "out", shift: 0, botched, hold: 0 };
        }
      }

      if (holding) {
        t.a = t.v > 0 ? -t.v / dt : 0;
        t.v = 0;
        t.braking = true;
        continue;
      }
      if (reversing) {
        const step = 30 * dt;
        t.x -= dir * step;
        t.v = 0;
        t.a = 0;
        t.braking = false;
        t.wheelAngle = (t.wheelAngle - step * 9.5 + 360) % 360;
        continue;
      }

      const pushing = t.passing && (t.passing.phase === "out" || t.passing.phase === "alongside");
      const maxAccel = t.kind === "arrival" ? 135 : t.kind === "tow" ? 70 : pushing ? 120 : 75;
      const comfBrake = t.kind === "arrival" ? 165 : 110;
      let targetV = t.brakeHoldTimer > 0 || t.broken ? 0 : pushing && tgt ? passSpeed(t, tgt) : t.desiredSpeed;
      // Aborting next to a moving truck: ease off and let it pull ahead
      if (t.passing?.phase === "abort" && tgt && gapAhead(t, tgt) < MIN_TRUCK_GAP) targetV = Math.max(0, tgt.v - 35);

      // Distance to unloading berth stop-line (only while not yet unloaded)
      let berthGap = Infinity;
      if (t.kind === "arrival" && !t.unloaded && t.stopX !== null) {
        berthGap = Math.max(0, t.x - t.stopX);
      }

      // Distance to lead truck's rear bumper
      let leadGap = Infinity;
      let leadV = targetV;
      if (lead) {
        leadGap = gapAhead(t, lead);
        leadV = lead.v;
      }
      // Oncoming obstacle closes at both speeds
      if (head && headGap < leadGap) {
        leadGap = headGap;
        leadV = -head.v;
      }

      // Parked at unloading bay: hold brakes while forklift unloads parcel
      if (t.kind === "arrival" && !t.unloaded && berthGap <= 6 && t.v < 18 && leadGap > MIN_TRUCK_GAP) {
        const decel = -t.v / Math.max(dt, 0.016);
        t.a = decel;
        t.v = 0;
        if (t.stopX !== null && t.x > t.stopX) t.x = t.stopX;
        t.braking = true;
        t.unloadTimer = Math.max(0, t.unloadTimer - dt);
        if (t.unloadTimer <= 0) {
          t.unloaded = true;
          t.pitchVel += 9; // subtle suspension release when container lifts off
        }
      } else {
        let acc: number;
        if (targetV <= 0.5) {
          acc = -Math.min(220, t.v * 5 + 45);
        } else {
          const freeRatio = t.v / targetV;
          acc = maxAccel * (1 - freeRatio * freeRatio * freeRatio * freeRatio);
        }

        // Apply car-following / berth-stop IDM interaction against closest obstacle
        const useBerth = berthGap < leadGap;
        const obsGap = useBerth ? berthGap : leadGap;
        const obsV = useBerth ? 0 : leadV;
        const desiredMinGap = useBerth ? 2 : MIN_TRUCK_GAP + 8;

        if (obsGap < 280) {
          const approachRate = t.v - obsV;
          const dynamicGap =
            desiredMinGap +
            Math.max(
              0,
              t.v * 0.65 + (t.v * approachRate) / (2 * Math.sqrt(maxAccel * comfBrake))
            );
          const safeGap = Math.max(obsGap, 1.5);
          acc -= maxAccel * (dynamicGap / safeGap) * (dynamicGap / safeGap);
        }

        acc = Math.max(-320, Math.min(maxAccel, acc));
        const nextV = Math.max(0, t.v + acc * dt);
        t.a = (nextV - t.v) / dt;
        t.v = nextV;
        t.x += dir * t.v * dt;

        // Snap cleanly into unloading bay if crossing stopX while decelerating
        if (t.kind === "arrival" && !t.unloaded && t.stopX !== null && t.x <= t.stopX) {
          t.x = t.stopX;
          t.v = 0;
          t.a = -comfBrake;
        }

        t.braking =
          t.brakeHoldTimer > 0 ||
          t.a < -16 ||
          (t.v < 3 && (obsGap < MIN_TRUCK_GAP + 14 || (!t.unloaded && berthGap <= 8)));
      }

      // Hard rigid-body bumper non-penetration against leader
      if (lead) {
        if (lane === 0) {
          const minX = lead.x + lead.length + MIN_TRUCK_GAP;
          if (t.x < minX) {
            const impact = Math.max(0, t.v - lead.v);
            t.x = minX;
            t.v = Math.min(t.v, lead.v * 0.85);
            t.a = -comfBrake;
            t.pitchVel -= impact * 0.18;
            t.braking = true;
          }
        } else {
          const maxX = lead.x - t.length - MIN_TRUCK_GAP;
          if (t.x > maxX) {
            const impact = Math.max(0, t.v - lead.v);
            t.x = maxX;
            t.v = Math.min(t.v, lead.v * 0.85);
            t.a = -comfBrake;
            t.pitchVel -= impact * 0.18;
            t.braking = true;
          }
        }
      }
      if (head) {
        const g = gapAhead(t, head);
        if (g < MIN_TRUCK_GAP) {
          t.x -= dir * (MIN_TRUCK_GAP - g);
          t.pitchVel -= t.v * 0.18;
          t.v = 0;
          t.a = -comfBrake;
          t.braking = true;
        }
      }

      // Damped harmonic suspension pitch: braking dips nose (-deg), acceleration squats (+deg)
      const targetPitch = Math.max(-2.6, Math.min(2.0, t.a * 0.016));
      const springForce = (targetPitch - t.pitchDeg) * 42 - t.pitchVel * 8.5;
      t.pitchVel += springForce * dt;
      t.pitchDeg = Math.max(-3.2, Math.min(2.6, t.pitchDeg + t.pitchVel * dt));

      // Wheel rotation from ground distance traveled (radius ~6px -> deg = ds / 6 * 180/pi)
      t.wheelAngle = (t.wheelAngle + t.v * dt * 9.5) % 360;

      // Stuck in a queue too long: lean on the horn every few seconds
      const parked = t.kind === "arrival" && !t.unloaded && t.stopX !== null && Math.abs(t.x - t.stopX) < 1;
      // Someone overtaking head-on in our lane gets the horn right away
      const facedDown = head !== null && !outThere && headGap < 70;
      if (t.kind !== "tow" && !t.broken && !parked && t.brakeHoldTimer <= 0 && (t.v < STUCK_SPEED || facedDown)) {
        t.stuckTimer = facedDown ? Math.max(t.stuckTimer + dt, STUCK_HONK_AFTER + dt) : t.stuckTimer + dt;
        if (t.stuckTimer > STUCK_HONK_AFTER) {
          t.hornCooldown -= dt;
          if (t.hornCooldown <= 0) {
            honkIds.push(t.id);
            t.hornFlash = 0.45;
            t.hornCooldown = 2 + rand() * 3;
          }
        }
      } else {
        t.stuckTimer = 0;
        t.hornCooldown = 0;
      }
    }

    // Wrap ambient trucks safely behind the tail of their lane; retire exited arrivals
    for (const t of line) {
      const exited = lane === 0 ? t.x + t.length < -64 : t.x > w + 64;
      if (!exited || t.kind === "tow") continue;
      if (t.kind === "arrival") {
        doneArrivalIds.push(t.id);
        continue;
      }
      if (t.towedBy) {
        removeIds.add(t.towedBy);
        t.towedBy = null;
        t.broken = false;
        t.phaseTimer = 0;
        t.breakdownIn = 35 + rand() * 45;
      }
      rewrapped = true;
      t.passing = null;
      if (t.retiring) {
        removeIds.add(t.id);
        continue;
      }
      t.containers = randomContainers(rand);
      t.color = t.containers[0];
      t.length = ambientLength(t.containers.length);
      if (lane === 0) {
        const tailRear = line.reduce((m, o) => (o.id === t.id ? m : Math.max(m, o.x + o.length)), w);
        t.x = Math.max(w + 48, tailRear + 96);
      } else {
        const tailRear = line.reduce((m, o) => (o.id === t.id ? m : Math.min(m, o.x)), 0);
        t.x = Math.min(-t.length - 48, tailRear - t.length - 96);
      }
      // A new driver: some dawdle, some are in a hurry (and will want to overtake)
      t.desiredSpeed = 38 + rand() * 34;
      t.v = t.desiredSpeed * 0.9;
      t.a = 0;
    }
  }

  for (const id of doneArrivalIds) removeIds.add(id);
  return {
    trucks: [...next.filter((t) => !removeIds.has(t.id)), ...spawned],
    doneArrivalIds,
    honkIds,
    rosterChanged: rewrapped || removeIds.size > 0 || spawned.length > 0,
  };
}

/* ------------------------------------------------------------------ */
/* Inline & social video playback resolution                          */
/* ------------------------------------------------------------------ */

export interface CargoVideoSource {
  kind: "video" | "iframe";
  src: string;
  /** Official embed fallback when a direct <video> stream expires or blocks CORS */
  fallbackIframeSrc?: string;
  aspect: "16/9" | "9/16" | "4/5";
  provider: string;
  thumbUrl?: string;
}

const DIRECT_VIDEO_PATH = /\.(mp4|m4v|webm|mov|ogv|m3u8)$/i;
const SHORT_VIDEO_HOSTS = new Set(["vm.tiktok.com", "vt.tiktok.com", "fb.watch", "v.redd.it"]);
const IG_RESERVED = new Set(["accounts", "explore", "stories", "direct", "about", "legal", "developer"]);

function parseYtSeconds(raw: string | null): number {
  if (!raw) return 0;
  if (/^\d+$/.test(raw)) return Number(raw);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i.exec(raw);
  if (!m) return 0;
  return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
}

export function extractXStatusId(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.toLowerCase().replace(/^(www|mobile)\./, "");
    if (host !== "x.com" && host !== "twitter.com" && host !== "fxtwitter.com" && host !== "vxtwitter.com") {
      return null;
    }
    const m = /^\/(?:[^/]+|i\/web)\/status\/(\d+)/.exec(u.pathname);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

export function xTweetEmbedUrl(statusId: string): string {
  return `https://platform.twitter.com/embed/Tweet.html?id=${statusId}&theme=dark&dnt=true`;
}

/**
 * Resolves a public video or social-media URL into an inline `<video>` or official `<iframe>` player.
 */
export function resolveVideoUrl(
  rawUrl?: string | null,
  opts?: { parentHost?: string; includePostEmbeds?: boolean }
): CargoVideoSource | null {
  if (!rawUrl) return null;
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;

  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const parentHost = opts?.parentHost || "localhost";

  // Imgur .gifv -> native .mp4
  if ((host === "imgur.com" || host === "i.imgur.com") && /\.gifv$/i.test(u.pathname)) {
    const mp4 = `https://i.imgur.com${u.pathname.replace(/\.gifv$/i, ".mp4")}`;
    return { kind: "video", src: mp4, aspect: "16/9", provider: "Imgur" };
  }

  // Giphy -> native .mp4
  if (host === "giphy.com" || host === "media.giphy.com" || host === "i.giphy.com") {
    const gm = /\/(?:gifs\/(?:.*-)?|media\/)([A-Za-z0-9]{8,})/.exec(u.pathname);
    if (gm) {
      return { kind: "video", src: `https://i.giphy.com/media/${gm[1]}/giphy.mp4`, aspect: "16/9", provider: "Giphy" };
    }
  }

  // Direct video stream (.mp4, .webm, .mov, .m4v, .m3u8)
  if (DIRECT_VIDEO_PATH.test(u.pathname)) {
    return { kind: "video", src: u.toString(), aspect: "16/9", provider: host };
  }

  // YouTube (watch, youtu.be, shorts, live, embed)
  if (
    host === "youtu.be" ||
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    let id: string | null = null;
    let isShorts = false;
    if (host === "youtu.be") {
      id = u.pathname.split("/").filter(Boolean)[0] ?? null;
    } else if (u.pathname === "/watch") {
      id = u.searchParams.get("v");
    } else {
      const m = /^\/(shorts|live|embed|v)\/([A-Za-z0-9_-]{6,20})/.exec(u.pathname);
      if (m) {
        isShorts = m[1] === "shorts";
        id = m[2];
      }
    }
    if (id && /^[A-Za-z0-9_-]{6,20}$/.test(id)) {
      const start = parseYtSeconds(u.searchParams.get("t") || u.searchParams.get("start"));
      return {
        kind: "iframe",
        src: `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1${start > 0 ? `&start=${start}` : ""}`,
        aspect: isShorts ? "9/16" : "16/9",
        provider: "YouTube",
        thumbUrl: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      };
    }
  }

  // Vimeo (standard + unlisted hash + player URLs)
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const vm =
      host === "player.vimeo.com"
        ? /^\/video\/(\d+)/.exec(u.pathname)
        : /^\/(?:channels\/[^/]+\/|groups\/[^/]+\/videos\/|manage\/videos\/|video\/)?(\d+)(?:\/([a-f0-9]+))?/i.exec(
            u.pathname
          );
    if (vm) {
      const hash = vm[2] || u.searchParams.get("h");
      return {
        kind: "iframe",
        src: `https://player.vimeo.com/video/${vm[1]}${hash ? `?h=${encodeURIComponent(hash)}` : ""}`,
        aspect: "16/9",
        provider: "Vimeo",
      };
    }
  }

  // TikTok (@user/video/ID, /video/ID, /v/ID, /player/v1/ID, /embed/v2/ID)
  if (host === "tiktok.com" || host === "m.tiktok.com") {
    const tm = /^\/(?:@[^/]+\/video|video|v|player\/v1|embed(?:\/v2)?)\/(\d+)/.exec(u.pathname);
    if (tm) {
      return {
        kind: "iframe",
        src: `https://www.tiktok.com/player/v1/${tm[1]}?music_info=1&description=1&rel=0`,
        aspect: "9/16",
        provider: "TikTok",
      };
    }
  }

  // Instagram Reels, IGTV, and (optionally in inspector) Posts
  if (host === "instagram.com" || host === "instagr.am") {
    const segs = u.pathname.split("/").filter(Boolean);
    const offset = segs.length >= 3 && !IG_RESERVED.has(segs[0].toLowerCase()) ? 1 : 0;
    const rawKind = segs[offset]?.toLowerCase();
    const code = segs[offset + 1];
    if (code && /^[A-Za-z0-9_-]{5,40}$/.test(code)) {
      if (rawKind === "reel" || rawKind === "reels" || rawKind === "tv") {
        const kind = rawKind === "reels" ? "reel" : rawKind;
        return {
          kind: "iframe",
          src: `https://www.instagram.com/${kind}/${code}/embed/`,
          aspect: "9/16",
          provider: "Instagram",
        };
      }
      if (rawKind === "p" && opts?.includePostEmbeds) {
        return {
          kind: "iframe",
          src: `https://www.instagram.com/p/${code}/embed/`,
          aspect: "4/5",
          provider: "Instagram",
        };
      }
    }
  }

  // X / Twitter explicit /video/N share URLs
  const xId = extractXStatusId(rawUrl);
  if (xId && /\/video\/\d+\/?$/.test(u.pathname)) {
    return {
      kind: "iframe",
      src: xTweetEmbedUrl(xId),
      aspect: "16/9",
      provider: "X",
    };
  }

  // Facebook Watch, Reels, and Videos
  if (host === "facebook.com" || host === "m.facebook.com" || host === "web.facebook.com") {
    const isReel = /^\/reel\/\d+/.test(u.pathname);
    const isWatch = (u.pathname.startsWith("/watch") && (u.searchParams.has("v") || /^\/watch\/\d+/.test(u.pathname))) ||
      /^\/[^/]+\/videos\/\d+/.test(u.pathname) ||
      (u.pathname === "/video.php" && u.searchParams.has("v"));
    if (isReel || isWatch) {
      const clean = new URL(u.origin + u.pathname);
      const v = u.searchParams.get("v");
      if (v) clean.searchParams.set("v", v);
      return {
        kind: "iframe",
        src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(clean.toString())}&show_text=false`,
        aspect: isReel ? "9/16" : "16/9",
        provider: "Facebook",
      };
    }
  }

  // Loom
  if (host === "loom.com") {
    const lm = /^\/(?:share|embed)\/([a-f0-9]{24,})/i.exec(u.pathname);
    if (lm) {
      return { kind: "iframe", src: `https://www.loom.com/embed/${lm[1]}`, aspect: "16/9", provider: "Loom" };
    }
  }

  // Streamable
  if (host === "streamable.com") {
    const sm = /^\/(?:e\/)?([a-z0-9]{4,16})$/i.exec(u.pathname);
    if (sm) {
      return { kind: "iframe", src: `https://streamable.com/e/${sm[1]}`, aspect: "16/9", provider: "Streamable" };
    }
  }

  // Dailymotion
  if (host === "dailymotion.com" || host === "dai.ly") {
    const dm = host === "dai.ly" ? /^\/([a-z0-9]+)/i.exec(u.pathname) : /^\/(?:embed\/)?video\/([a-z0-9]+)/i.exec(u.pathname);
    if (dm) {
      return { kind: "iframe", src: `https://www.dailymotion.com/embed/video/${dm[1]}`, aspect: "16/9", provider: "Dailymotion" };
    }
  }

  // Twitch VODs & Clips
  if (host === "twitch.tv" || host === "m.twitch.tv" || host === "clips.twitch.tv") {
    if (host === "clips.twitch.tv") {
      const slug = u.pathname.split("/").filter(Boolean)[0];
      if (slug) {
        return {
          kind: "iframe",
          src: `https://clips.twitch.tv/embed?clip=${encodeURIComponent(slug)}&parent=${encodeURIComponent(parentHost)}&autoplay=false`,
          aspect: "16/9",
          provider: "Twitch",
        };
      }
    } else {
      const vm = /^\/videos\/(\d+)/.exec(u.pathname);
      if (vm) {
        return {
          kind: "iframe",
          src: `https://player.twitch.tv/?video=${vm[1]}&parent=${encodeURIComponent(parentHost)}&autoplay=false`,
          aspect: "16/9",
          provider: "Twitch",
        };
      }
      const cm = /^\/[^/]+\/clip\/([A-Za-z0-9_-]+)/.exec(u.pathname);
      if (cm) {
        return {
          kind: "iframe",
          src: `https://clips.twitch.tv/embed?clip=${encodeURIComponent(cm[1])}&parent=${encodeURIComponent(parentHost)}&autoplay=false`,
          aspect: "16/9",
          provider: "Twitch",
        };
      }
    }
  }

  return null;
}

/** Resolves any uploaded video file OR video/social link on a CargoItem. */
export function resolveCargoVideo(
  item: Pick<CargoItem, "kind" | "mimeType" | "fileName" | "downloadUrl" | "sourceUrl" | "width" | "height" | "linkMeta">,
  opts?: { parentHost?: string }
): CargoVideoSource | null {
  if (
    item.downloadUrl &&
    (item.mimeType?.startsWith("video/") || DIRECT_VIDEO_PATH.test(item.fileName || "") || DIRECT_VIDEO_PATH.test(item.downloadUrl))
  ) {
    const vertical = Boolean(item.width && item.height && item.height > item.width * 1.1);
    return {
      kind: "video",
      src: item.downloadUrl,
      aspect: vertical ? "9/16" : "16/9",
      provider: "קובץ",
    };
  }
  return resolveVideoUrl(item.sourceUrl, {
    parentHost: opts?.parentHost,
    includePostEmbeds: !item.linkMeta?.previewImage,
  });
}

/** True when a parcel card on the dock represents a video (uploaded file or video/social link). */
export function isPlayableVideoItem(
  item: Pick<CargoItem, "kind" | "mimeType" | "fileName" | "downloadUrl" | "sourceUrl">
): boolean {
  if (item.mimeType?.startsWith("video/") || DIRECT_VIDEO_PATH.test(item.fileName || "")) return true;
  if (resolveVideoUrl(item.sourceUrl)) return true;
  if (!item.sourceUrl) return false;
  try {
    const u = new URL(item.sourceUrl);
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (SHORT_VIDEO_HOSTS.has(host)) return true;
    if (host === "tiktok.com" && u.pathname.startsWith("/t/")) return true;
  } catch {
    return false;
  }
  return false;
}

/**
 * Reads what a phone share sheet sent to /add (iOS Shortcut or Android share target).
 * Apps put the link in `url`, in `text` ("Look at this https://…") or even in `title`,
 * so the first http(s) link found anywhere wins; with no link, the text lands as a quote.
 */
export function parseSharedCargo(params: {
  url?: string | null;
  text?: string | null;
  title?: string | null;
}): { kind: "link"; url: string } | { kind: "quote"; text: string } | null {
  for (const raw of [params.url, params.text, params.title]) {
    const match = raw?.match(/https?:\/\/[^\s<>"']+/i);
    if (!match) continue;
    try {
      const parsed = new URL(match[0].replace(/[),.!?\]]+$/, ""));
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return { kind: "link", url: parsed.toString() };
      }
    } catch {
      // Try the next field
    }
  }
  const text = [params.text, params.title].map((t) => t?.trim()).find((t) => t && t.length >= 2);
  return text ? { kind: "quote", text } : null;
}
