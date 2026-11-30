import type {
  AdvancedSearchFilters,
  CargoItem,
  Crate,
  Person,
  SignalColorKey,
} from "./types.ts";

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

export const LEVEL_NOUNS = [
  { one: "אונייה", many: "אוניות" },
  { one: "מכולה", many: "מכולות" },
  { one: "ארגז", many: "ארגזים" },
  { one: "חבילה", many: "חבילות" },
] as const;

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
    item.quoteText,
    item.notes,
    item.textExcerpt,
    item.aiSummary,
    item.sourceUrl,
    item.bookMeta?.author,
    item.linkMeta?.siteName,
    item.linkMeta?.excerpt,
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

  return (
    vecScore * 0.52 +
    tagScore * 0.22 +
    sharedCreator * 0.14 +
    sharedCrate * 0.07 +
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
}

/**
 * Ranks previously used tags across cargo items and crew members, boosting tags
 * already used in the active crate(s) or by the selected creator(s), and filtering
 * live as the user types.
 */
export function rankSuggestedTags(opts: {
  items: ReadonlyArray<Pick<CargoItem, "tags" | "crateIds" | "creatorNames">>;
  people?: ReadonlyArray<Pick<Person, "tags" | "crateIds" | "name">>;
  selectedTags: ReadonlyArray<string>;
  query?: string;
  crateIds?: ReadonlyArray<string>;
  creatorNames?: ReadonlyArray<string>;
  limit?: number;
}): SuggestedTag[] {
  const excluded = new Set(opts.selectedTags.map(normalizeTag).filter(Boolean));
  const crateSet = new Set(opts.crateIds ?? []);
  const creatorSet = new Set((opts.creatorNames ?? []).map((n) => n.trim().toLowerCase()).filter(Boolean));
  const q = normalizeTag(opts.query ?? "");
  const limit = opts.limit ?? 10;

  const stats = new Map<string, { count: number; score: number; contextual: boolean }>();

  const bump = (rawTag: string, inCrate: boolean, sameCreator: boolean) => {
    const tag = normalizeTag(rawTag);
    if (!tag || excluded.has(tag)) return;
    if (q && !tag.includes(q)) return;
    const prev = stats.get(tag) ?? { count: 0, score: 0, contextual: false };
    prev.count += 1;
    prev.score += 1 + (inCrate ? 3.5 : 0) + (sameCreator ? 3 : 0);
    if (inCrate || sameCreator) prev.contextual = true;
    stats.set(tag, prev);
  };

  for (const item of opts.items) {
    const inCrate = crateSet.size > 0 && item.crateIds.some((id) => crateSet.has(id));
    const sameCreator =
      creatorSet.size > 0 && item.creatorNames.some((n) => creatorSet.has(n.trim().toLowerCase()));
    for (const t of item.tags) bump(t, inCrate, sameCreator);
  }

  for (const person of opts.people ?? []) {
    const inCrate = crateSet.size > 0 && person.crateIds.some((id) => crateSet.has(id));
    const sameCreator = creatorSet.has(person.name.trim().toLowerCase());
    for (const t of person.tags) bump(t, inCrate, sameCreator);
  }

  return [...stats.entries()]
    .map(([tag, s]) => ({
      tag,
      count: s.count,
      contextual: s.contextual,
      rank: s.score + (q && tag.startsWith(q) ? 20 : 0) + (q && tag === q ? 40 : 0),
    }))
    .sort((a, b) => b.rank - a.rank || b.count - a.count || a.tag.localeCompare(b.tag))
    .slice(0, limit)
    .map(({ tag, count, contextual }) => ({ tag, count, contextual }));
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

export interface TruckBody {
  id: string;
  /** 0 = westbound (right -> left), 1 = eastbound (left -> right) */
  lane: 0 | 1;
  kind: "ambient" | "arrival";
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
  color: string;
  thumb?: string | null;
}

export function createAmbientTrucks(roadWidth: number): TruckBody[] {
  const w = Math.max(480, roadWidth);
  return [
    {
      id: "amb-w-1",
      lane: 0,
      kind: "ambient",
      x: w * 0.24,
      length: 120,
      v: 52,
      a: 0,
      desiredSpeed: 58,
      pitchDeg: 0,
      pitchVel: 0,
      wheelAngle: 0,
      braking: false,
      stopX: null,
      unloadTimer: 0,
      unloaded: true,
      brakeHoldTimer: 0,
      color: "#F96928",
    },
    {
      id: "amb-w-2",
      lane: 0,
      kind: "ambient",
      x: w * 0.78 + 140,
      length: 120,
      v: 44,
      a: 0,
      desiredSpeed: 46,
      pitchDeg: 0,
      pitchVel: 0,
      wheelAngle: 0,
      braking: false,
      stopX: null,
      unloadTimer: 0,
      unloaded: true,
      brakeHoldTimer: 0,
      color: "#6AB19B",
    },
    {
      id: "amb-e-1",
      lane: 1,
      kind: "ambient",
      x: w * 0.62,
      length: 124,
      v: 46,
      a: 0,
      desiredSpeed: 50,
      pitchDeg: 0,
      pitchVel: 0,
      wheelAngle: 0,
      braking: false,
      stopX: null,
      unloadTimer: 0,
      unloaded: true,
      brakeHoldTimer: 0,
      color: "#6878F6",
    },
    {
      id: "amb-e-2",
      lane: 1,
      kind: "ambient",
      x: w * 0.08 - 140,
      length: 124,
      v: 54,
      a: 0,
      desiredSpeed: 62,
      pitchDeg: 0,
      pitchVel: 0,
      wheelAngle: 0,
      braking: false,
      stopX: null,
      unloadTimer: 0,
      unloaded: true,
      brakeHoldTimer: 0,
      color: "#C2826B",
    },
  ];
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
  const length = 168;
  const maxRear = trucks
    .filter((t) => t.lane === 0)
    .reduce((max, t) => Math.max(max, t.x + t.length + MIN_TRUCK_GAP + 28), w + 36);
  const stopX = Math.max(96, Math.min(w - length - 72, Math.round(w * 0.44 - length * 0.5)));

  return [
    ...trucks,
    {
      id: arrival.key,
      lane: 0,
      kind: "arrival",
      x: maxRear,
      length,
      v: 96,
      a: 0,
      desiredSpeed: 118,
      pitchDeg: 0,
      pitchVel: 0,
      wheelAngle: 0,
      braking: false,
      stopX,
      unloadTimer: 1.35,
      unloaded: false,
      brakeHoldTimer: 0,
      color: arrival.color,
      thumb: arrival.thumb ?? null,
    },
  ];
}

/**
 * ponytail: 1D Intelligent-Driver car-following + hard bumper non-penetration + damped
 * pitch spring. O(n log n) per lane (n <= ~12 trucks on screen); if lane switching or 2D
 * steering is ever needed, upgrade to 2D OBB impulse resolution.
 */
export function stepTruckTraffic(
  prev: ReadonlyArray<TruckBody>,
  rawDt: number,
  roadWidth: number
): { trucks: TruckBody[]; doneArrivalIds: string[] } {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  if (dt === 0) return { trucks: [...prev], doneArrivalIds: [] };

  const w = Math.max(480, roadWidth);
  const next = prev.map((t) => ({ ...t }));
  const doneArrivalIds: string[] = [];

  for (const lane of [0, 1] as const) {
    const dir = lane === 0 ? -1 : 1;
    // Sort front-to-back along travel direction: leader first, followers behind.
    const line = next
      .filter((t) => t.lane === lane)
      .sort((a, b) => (lane === 0 ? a.x - b.x : b.x - a.x));

    for (let i = 0; i < line.length; i++) {
      const t = line[i];
      const lead = i > 0 ? line[i - 1] : null;

      if (t.brakeHoldTimer > 0) {
        t.brakeHoldTimer = Math.max(0, t.brakeHoldTimer - dt);
      }

      const maxAccel = t.kind === "arrival" ? 135 : 75;
      const comfBrake = t.kind === "arrival" ? 165 : 110;
      const targetV = t.brakeHoldTimer > 0 ? 0 : t.desiredSpeed;

      // Distance to unloading berth stop-line (only while not yet unloaded)
      let berthGap = Infinity;
      if (t.kind === "arrival" && !t.unloaded && t.stopX !== null) {
        berthGap = Math.max(0, t.x - t.stopX);
      }

      // Distance to lead truck's rear bumper
      let leadGap = Infinity;
      let leadV = targetV;
      if (lead) {
        leadGap = lane === 0 ? t.x - (lead.x + lead.length) : lead.x - (t.x + t.length);
        leadV = lead.v;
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

      // Damped harmonic suspension pitch: braking dips nose (-deg), acceleration squats (+deg)
      const targetPitch = Math.max(-2.6, Math.min(2.0, t.a * 0.016));
      const springForce = (targetPitch - t.pitchDeg) * 42 - t.pitchVel * 8.5;
      t.pitchVel += springForce * dt;
      t.pitchDeg = Math.max(-3.2, Math.min(2.6, t.pitchDeg + t.pitchVel * dt));

      // Wheel rotation from ground distance traveled (radius ~6px -> deg = ds / 6 * 180/pi)
      t.wheelAngle = (t.wheelAngle + t.v * dt * 9.5) % 360;
    }

    // Wrap ambient trucks safely behind the tail of their lane; retire exited arrivals
    for (const t of line) {
      if (lane === 0 && t.x + t.length < -64) {
        if (t.kind === "arrival") {
          doneArrivalIds.push(t.id);
        } else {
          const tailRear = line.reduce((m, o) => (o.id === t.id ? m : Math.max(m, o.x + o.length)), w);
          t.x = Math.max(w + 48, tailRear + 96);
          t.v = t.desiredSpeed * 0.9;
          t.a = 0;
        }
      } else if (lane === 1 && t.x > w + 64) {
        const tailRear = line.reduce((m, o) => (o.id === t.id ? m : Math.min(m, o.x)), 0);
        t.x = Math.min(-t.length - 48, tailRear - t.length - 96);
        t.v = t.desiredSpeed * 0.9;
        t.a = 0;
      }
    }
  }

  const doneSet = new Set(doneArrivalIds);
  return {
    trucks: next.filter((t) => !doneSet.has(t.id)),
    doneArrivalIds,
  };
}
