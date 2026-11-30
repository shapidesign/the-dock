import assert from "node:assert/strict";
import fs from "node:fs";
import { inferMimeType, isImageFile } from "../src/lib/image-processing.ts";
import {
  MIN_TRUCK_GAP,
  buildSearchTokens,
  canHoldChildren,
  classifyClipboardText,
  cosineSimilarity,
  createAmbientTrucks,
  deterministicFeatureVector,
  enqueueArrivalTruck,
  fileBadge,
  filterAndRankCargo,
  getCrateDepth,
  getCratePath,
  getDescendantCrateIds,
  hexToColorFamily,
  normalizeSuggestedTags,
  rankSuggestedCreators,
  rankSuggestedTags,
  scoreCargoProximity,
  stepTruckTraffic,
  tagColorKey,
  truncateSmart,
} from "../src/lib/dock-utils.ts";

const crate = (id, parentId = null) => ({
  id,
  name: id,
  parentId,
  color: "orange",
  shape: "container",
  order: 0,
  createdAt: 1,
  updatedAt: 1,
});

const item = (id, crateIds, extra = {}) => ({
  id,
  kind: "image",
  title: id,
  creatorIds: [],
  creatorNames: [],
  sourceUrl: null,
  tags: [],
  crateIds,
  createdAt: 1,
  updatedAt: 1,
  ...extra,
});

// ship > container > crate > package
const crates = [
  crate("ship"),
  crate("container", "ship"),
  crate("crate", "container"),
  crate("package", "crate"),
  crate("other-ship"),
];

const NO_FILTERS = {
  query: "",
  kinds: [],
  crateId: null,
  includeSubcrates: true,
  creatorName: null,
  tags: [],
  tagMatchMode: "all",
  colorFamily: null,
  dateRange: "all",
  proximityAnchorId: null,
  semanticMode: false,
};

// 1. Four-level hierarchy and the cap on a fifth level
assert.equal(getCrateDepth(crates, "ship"), 0);
assert.equal(getCrateDepth(crates, "container"), 1);
assert.equal(getCrateDepth(crates, "crate"), 2);
assert.equal(getCrateDepth(crates, "package"), 3);
assert.equal(canHoldChildren(crates, null), true, "harbor holds ships");
assert.equal(canHoldChildren(crates, "crate"), true, "crate holds packages");
assert.equal(canHoldChildren(crates, "package"), false, "no fifth level");

assert.deepEqual(
  getCratePath(crates, "package").map((c) => c.id),
  ["ship", "container", "crate", "package"]
);
assert.ok(getDescendantCrateIds(crates, "ship").includes("package"));
assert.ok(!getDescendantCrateIds(crates, "ship").includes("other-ship"));

// 2. One item stowed in two places shows under both; harbor-wide search spans all locations
const items = [item("shared", ["package", "other-ship"]), item("loose", [])];
const inShip = filterAndRankCargo(items, crates, { ...NO_FILTERS, crateId: "ship" });
const inOther = filterAndRankCargo(items, crates, { ...NO_FILTERS, crateId: "other-ship" });
assert.ok(inShip.some((i) => i.id === "shared"), "shared item under ship subtree");
assert.ok(inOther.some((i) => i.id === "shared"), "shared item under other ship");
assert.ok(!inShip.some((i) => i.id === "loose"));

const crossHarborItems = [
  item("red-ship-poster", ["ship"], { dominantColors: ["#E03131"] }),
  item("red-deep-crate", ["crate"], { suggestedTags: ["red", "editorial"] }),
  item("red-other-ship", ["other-ship"], { tags: ["red"] }),
  item("red-loose", [], { title: "Red chair" }),
  item("blue-container", ["container"], { dominantColors: ["#2563EB"] }),
  item("quote-orange-card", ["ship"], { kind: "quote", quoteText: "Less, but better", dominantColors: ["#F96928"] }),
];
const redHits = filterAndRankCargo(crossHarborItems, crates, { ...NO_FILTERS, query: "red" }).map((i) => i.id);
assert.deepEqual(
  redHits.sort(),
  ["red-deep-crate", "red-loose", "red-other-ship", "red-ship-poster"],
  "global search returns matching items across all ships, containers, crates, and loose quay"
);
const hebrewRedHits = filterAndRankCargo(crossHarborItems, crates, { ...NO_FILTERS, query: "אדום" }).map((i) => i.id);
assert.deepEqual(hebrewRedHits, ["red-ship-poster"], "chromatic red swatch matches Hebrew color query too");

// 3. Tag colors are deterministic and case-insensitive
assert.equal(tagColorKey("Swiss"), tagColorKey("swiss"));
assert.equal(tagColorKey("typography"), tagColorKey("typography"));
assert.notEqual(tagColorKey("a"), "charcoal");

// 4. Clipboard classification
assert.deepEqual(classifyClipboardText("  https://coolshap.es/  "), {
  kind: "link",
  url: "https://coolshap.es/",
});
assert.equal(classifyClipboardText("   "), null);

// 5. Color families
assert.equal(hexToColorFamily("#F96928"), "warm");
assert.equal(hexToColorFamily("#121418"), "mono");

// 6. Vector proximity
const vA = deterministicFeatureVector("Swiss typographic grid concert poster");
const vB = deterministicFeatureVector("Zurich Swiss grid exhibition poster");
const vC = deterministicFeatureVector("Alpine timber armchair furniture");
assert.equal(vA.length, 768);
assert.ok(cosineSimilarity(vA, vB) > cosineSimilarity(vA, vC));

const poster = item("poster", [], { tags: ["swiss"], vectorPreview: vA });
const poster2 = item("poster2", [], { tags: ["swiss"], vectorPreview: vB });
const chair = item("chair", [], { tags: ["wood"], vectorPreview: vC });
assert.ok(scoreCargoProximity(poster, poster2) > scoreCargoProximity(poster, chair));

// 7. Suggested tags: lowercase, strip hash, drop duplicates and tags already on the item
assert.deepEqual(
  normalizeSuggestedTags([" #Brutalism ", "brutalism", "serif", "Swiss"], ["serif"]),
  ["brutalism", "swiss"]
);
assert.deepEqual(normalizeSuggestedTags(["a", "b", "c"], [], 2), ["a", "b"]);

// 8. Truncation
assert.equal(truncateSmart("short"), "short");

// File badges: extension from name, mime fallback, unknown → grey
assert.deepEqual(fileBadge({ fileName: "Brief.Final.PDF" }), { ext: "pdf", color: "#FF6B5E" });
assert.equal(fileBadge({ fileName: "notes.md" }).ext, "md");
assert.equal(fileBadge({ fileName: "clip", mimeType: "video/mp4" }).ext, "mp4");
assert.equal(fileBadge({ fileName: "archive.zip" }).color, "#9AA3B2");

// 9. Used-tag & used-name suggestions: context boost, exclusion, prefix filter
const catalogItems = [
  item("c1", ["ship"], { tags: ["טיפוגרפיה", "גריד"], creatorNames: ["Otl Aicher"] }),
  item("c2", ["ship"], { tags: ["טיפוגרפיה", "שווייץ"], creatorNames: ["Josef Müller-Brockmann"] }),
  item("c3", ["other-ship"], { tags: ["ברוטליזם"], creatorNames: ["Tadao Ando"] }),
  item("c4", ["other-ship"], { tags: ["ברוטליזם"], creatorNames: ["Tadao Ando"] }),
];
const catalogPeople = [
  {
    id: "p1",
    name: "Dieter Rams",
    role: "מעצב תעשייתי",
    externalUrl: null,
    wikidataId: null,
    crateIds: ["ship"],
    tags: ["פונקציונליזם", "גריד"],
  },
];

const shipTags = rankSuggestedTags({
  items: catalogItems,
  people: catalogPeople,
  selectedTags: ["גריד"],
  crateIds: ["ship"],
});
assert.ok(!shipTags.some((s) => s.tag === "גריד"), "excludes already selected tag");
assert.equal(shipTags[0].tag, "טיפוגרפיה", "crate-contextual tag outranks unrelated global tags");

const typedTags = rankSuggestedTags({
  items: catalogItems,
  people: catalogPeople,
  selectedTags: [],
  query: "ברו",
});
assert.deepEqual(typedTags.map((s) => s.tag), ["ברוטליזם"]);

const shipCreators = rankSuggestedCreators({
  items: catalogItems,
  people: catalogPeople,
  selectedNames: ["Otl Aicher"],
  crateIds: ["ship"],
});
assert.ok(!shipCreators.some((c) => c.name === "Otl Aicher"), "excludes selected creator");
assert.ok(
  shipCreators.slice(0, 2).some((c) => c.name === "Dieter Rams"),
  "surfaces roster creator linked to active crate"
);
const unsavedCreatorsOnly = rankSuggestedCreators({
  items: catalogItems,
  people: catalogPeople,
  selectedNames: [],
  excludeRoster: true,
});
assert.ok(!unsavedCreatorsOnly.some((c) => c.name === "Dieter Rams"), "excludeRoster hides saved crew");
assert.equal(unsavedCreatorsOnly[0].name, "Tadao Ando", "ranks most-used unsaved cargo creator first");

// 10. Semitrailer multi-lane physics: zero overlap across simultaneous arrivals & brake checks
let road = createAmbientTrucks(1200);
road = enqueueArrivalTruck(road, { key: "arr-1", color: "#F96928" }, 1200);
road = enqueueArrivalTruck(road, { key: "arr-2", color: "#DBFA38" }, 1200);
road = enqueueArrivalTruck(road, { key: "arr-3", color: "#6878F6" }, 1200);
road[0].brakeHoldTimer = 1.2; // force lead ambient truck to hit brakes

const completedArrivals = new Set();
let observedConvoyBraking = false;

for (let step = 0; step < 1200; step++) {
  const res = stepTruckTraffic(road, 1 / 30, 1200);
  road = res.trucks;
  for (const id of res.doneArrivalIds) completedArrivals.add(id);

  for (const lane of [0, 1]) {
    const sorted = road.filter((t) => t.lane === lane).sort((a, b) => a.x - b.x);
    for (let i = 1; i < sorted.length; i++) {
      const left = sorted[i - 1];
      const right = sorted[i];
      const clearGap = right.x - (left.x + left.length);
      assert.ok(
        clearGap >= MIN_TRUCK_GAP - 0.01,
        `trucks ${left.id} and ${right.id} in lane ${lane} overlapped (gap=${clearGap.toFixed(2)})`
      );
    }
  }

  if (road.filter((t) => t.lane === 0 && t.braking).length >= 2) {
    observedConvoyBraking = true;
  }
}

assert.ok(observedConvoyBraking, "trailing trucks brake behind stopped/slowed lead truck");
assert.deepEqual(
  [...completedArrivals].sort(),
  ["arr-1", "arr-2", "arr-3"],
  "all queued arrival trucks unload in turn and exit cleanly"
);

// 11. PDF & WebP classification + Firestore security rules schema alignment
assert.equal(isImageFile({ type: "", name: "poster.webp" }), true, ".webp with empty browser mime is still image");
assert.equal(isImageFile({ type: "image/webp", name: "clip" }), true);
assert.equal(isImageFile({ type: "application/pdf", name: "spec.pdf" }), false);
assert.equal(inferMimeType({ type: "", name: "spec.PDF" }), "application/pdf");
assert.equal(inferMimeType({ type: "", name: "hero.webp" }), "image/webp");

const rulesSource = fs.readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
for (const requiredToken of ["'file'", "'mimeType'", "'fileSize'", "'textExcerpt'", "'suggestedTags'"]) {
  assert.ok(
    rulesSource.includes(requiredToken),
    `firestore.rules must allow ${requiredToken} so PDF/WebP/file uploads never get rejected`
  );
}

// 12. Smart-tagging invariants: token cap within Firestore limit & server-side Gemini route
const manyParts = Array.from({ length: 200 }, (_, idx) => `uniqueToken${idx}`);
assert.ok(
  buildSearchTokens(manyParts).length <= 110,
  "buildSearchTokens must stay well under firestore.rules searchTokens limit (160)"
);
const visionRouteSource = fs.readFileSync(new URL("../src/app/api/vision/route.ts", import.meta.url), "utf8");
assert.ok(!visionRouteSource.includes("gemini-2.5-flash-lite"), "retired 2.5 flash-lite model must not be primary");
assert.ok(visionRouteSource.includes("gemini-flash-lite-latest"), "evergreen flash-lite fallback must exist");
const visionClientSource = fs.readFileSync(new URL("../src/lib/ai/visionAndVectors.ts", import.meta.url), "utf8");
assert.ok(!visionClientSource.includes("firebase/ai"), "client must use /api/vision instead of unprovisioned firebase/ai");

console.log("✓ Dock self-checks passed (hierarchy, multi-stow, used tags & names, truck physics, PDF/WebP/smart-tag rules).");
