import type {
  AdvancedSearchFilters,
  CargoItem,
  Crate,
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
      const haystack = [
        item.title,
        item.quoteText,
        item.aiSummary,
        item.sourceUrl,
        item.bookMeta?.author,
        ...item.creatorNames,
        ...item.tags,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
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
        const haystack = [
          item.title,
          item.quoteText,
          item.aiSummary,
          ...item.creatorNames,
          ...item.tags,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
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
