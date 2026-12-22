import assert from "node:assert/strict";
import fs from "node:fs";
import { trackCargoViewport } from "../src/lib/cargo-viewport.ts";
import { collectWashTiles, shuffleTiles } from "../src/lib/wash-tiles.ts";
import { DAILY_GOAL, dayKey, mergeDays, summarizeShift } from "../src/lib/shift-log.ts";
import {
  applyCargoImages,
  browserPreviewUrl,
  cargoImageFullUrls,
  isStoredImageUrl,
  previewCandidates,
  remotePreviewsToStore,
  getCargoImages,
  inferMimeType,
  isImageFile,
  thumbStoragePathFor,
} from "../src/lib/image-processing.ts";
import {
  MIN_TRUCK_GAP,
  ambientLength,
  buildSearchTokens,
  canHoldChildren,
  classifyClipboardText,
  cosineSimilarity,
  ambientTruckCount,
  createAmbientTrucks,
  setAmbientTarget,
  deterministicFeatureVector,
  dissolveCrate,
  enqueueArrivalTruck,
  fileBadge,
  filterAndRankCargo,
  getCrateDepth,
  getCratePath,
  getDescendantCrateIds,
  getUnitDestroyKind,
  extractXStatusId,
  hexToColorFamily,
  isPlayableVideoItem,
  normalizeSuggestedTags,
  rankSuggestedCreators,
  rankSuggestedTags,
  resolveCargoVideo,
  resolveVideoUrl,
  scoreCargoProximity,
  stepTruckTraffic,
  tagColorKey,
  truncateSmart,
} from "../src/lib/dock-utils.ts";
import { applyIdeaStatus, clampIdea, ideasForPlace, toggleExportTask } from "../src/lib/export-ideas.ts";
import { perspective, surfaceAt, surfaceHeight } from "../src/lib/sea.ts";
import {
  DEFAULT_MAP_VIEWPORT,
  MAP_H,
  MAP_REGION_PRESETS,
  MAP_W,
  MAX_MAP_ZOOM,
  aggregateWorldPorts,
  buildShippingRoutes,
  clampMapViewport,
  formatCoordsDMS,
  getWorldLandmassPaths,
  isPointInViewport,
  panMapByFraction,
  projectPoint,
  resolveKnownLocation,
  unprojectPoint,
  zoomMapAroundPoint,
} from "../src/lib/world-atlas.ts";

// Keyboard resizing/panning must follow the visible area, but user zoom must stay native.
const viewport = Object.assign(new EventTarget(), { height: 874, offsetTop: 0, scale: 1 });
const viewportStyles = new Map();
const stopTracking = trackCargoViewport(viewport, {
  setProperty: (name, value) => viewportStyles.set(name, value),
  removeProperty: (name) => viewportStyles.delete(name),
});
assert.equal(viewportStyles.get("--cargo-viewport-height"), "874px");
viewport.height = 504;
viewport.dispatchEvent(new Event("resize"));
viewport.offsetTop = 42;
viewport.dispatchEvent(new Event("scroll"));
assert.deepEqual([...viewportStyles.values()], ["42px", "504px"]);
viewport.scale = 1.5;
viewport.dispatchEvent(new Event("resize"));
assert.equal(viewportStyles.size, 0);
viewport.scale = 1;
viewport.dispatchEvent(new Event("resize"));
stopTracking();
viewport.dispatchEvent(new Event("resize"));
assert.equal(viewportStyles.size, 0);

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
  location: null,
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

// 1b. Unit deletion microinteraction mapping & one-level-up dissolution
assert.deepEqual(
  [0, 1, 2, 3].map(getUnitDestroyKind),
  ["sink", "smash", "explode", "rip"],
  "ship sinks, container smashes, crate blows up, package rips up"
);
{
  const dissolvedPkg = dissolveCrate(
    crates,
    [item("in-pkg", ["package"]), item("already-both", ["package", "crate"]), item("multi", ["package", "other-ship"])],
    "package",
    99
  );
  assert.ok(!dissolvedPkg.nextCrates.some((c) => c.id === "package"), "ripped package removed");
  assert.deepEqual(dissolvedPkg.nextItems.find((i) => i.id === "in-pkg").crateIds, ["crate"], "cargo moves up into parent crate");
  assert.deepEqual(dissolvedPkg.nextItems.find((i) => i.id === "already-both").crateIds, ["crate"], "deduplicates parent crate");
  assert.deepEqual(dissolvedPkg.nextItems.find((i) => i.id === "multi").crateIds, ["other-ship", "crate"], "preserves sibling crate links");

  const dissolvedShip = dissolveCrate(crates, [item("on-ship", ["ship"])], "ship", 100);
  assert.equal(dissolvedShip.nextCrates.find((c) => c.id === "container").parentId, null, "child container moves to harbor root");
  assert.deepEqual(dissolvedShip.nextItems.find((i) => i.id === "on-ship").crateIds, [], "sunk ship cargo washes onto root quay");
}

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

// 9b. Relevance beats popularity: co-occurrence, text, neighbours, AI first
const popular = Array.from({ length: 6 }, (_, i) => item(`pop${i}`, ["x"], { tags: ["פופולרי"] }));
const relCatalog = [
  ...popular,
  item("r1", ["y"], { tags: ["בטון", "ברוטליזם"] }),
  item("r2", ["y"], { tags: ["אדריכלות"], vectorPreview: [1, 0, 0] }),
];
const coTags = rankSuggestedTags({ items: relCatalog, selectedTags: ["ברוטליזם"] });
assert.equal(coTags[0].tag, "בטון", "tag that co-occurs with a chosen tag beats a merely popular one");
const textTags = rankSuggestedTags({ items: relCatalog, selectedTags: [], text: "בית בטון בתל אביב" });
assert.equal(textTags[0].tag, "בטון", "tag named in the item's text ranks first");
const nearTags = rankSuggestedTags({ items: relCatalog, selectedTags: [], vector: [0.9, 0.1, 0] });
assert.equal(nearTags[0].tag, "אדריכלות", "nearest-neighbour tags beat global frequency");
const aiRanked = rankSuggestedTags({ items: relCatalog, selectedTags: [], aiTags: ["מודרניזם"] });
assert.ok(aiRanked[0].tag === "מודרניזם" && aiRanked[0].ai, "AI suggestions lead and are flagged");
const selfSkip = rankSuggestedTags({ items: relCatalog, selectedTags: [], selfId: "r2", vector: [1, 0, 0] });
assert.ok(!selfSkip.some((s) => s.tag === "אדריכלות"), "the item being tagged doesn't suggest its own tags");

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
/** Who physically occupies a lane: its own non-passing trucks plus overtakers from the other lane */
const occupants = (trucks, lane) =>
  trucks.filter((t) => (t.lane === lane && !t.passing) || (t.lane !== lane && t.passing && t.passing.shift > 0.5));
const assertNoOverlap = (trucks) => {
  for (const lane of [0, 1]) {
    const sorted = occupants(trucks, lane).sort((a, b) => a.x - b.x);
    for (let i = 1; i < sorted.length; i++) {
      const gap = sorted[i].x - (sorted[i - 1].x + sorted[i - 1].length);
      assert.ok(gap >= MIN_TRUCK_GAP - 0.01, `${sorted[i - 1].id}/${sorted[i].id} overlapped in lane ${lane} (gap=${gap.toFixed(2)})`);
    }
  }
};
let road = createAmbientTrucks(1200);
road = enqueueArrivalTruck(road, { key: "arr-1", color: "#F96928" }, 1200);
road = enqueueArrivalTruck(road, { key: "arr-2", color: "#DBFA38" }, 1200);
road = enqueueArrivalTruck(road, { key: "arr-3", color: "#6878F6" }, 1200);
road[0].brakeHoldTimer = 1.2; // force lead ambient truck to hit brakes

const completedArrivals = new Set();
let observedConvoyBraking = false;

for (let step = 0; step < 1700; step++) {
  const res = stepTruckTraffic(road, 1 / 30, 1200);
  road = res.trucks;
  for (const id of res.doneArrivalIds) completedArrivals.add(id);
  assertNoOverlap(road);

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

// 10b. Breakdown -> queue honks -> tow truck backs in, hooks, and clears the lane
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
let jam = createAmbientTrucks(1200);
for (const t of jam) assert.equal(t.length, ambientLength(t.containers.length), `${t.id} length matches its boxes`);
const brokenSeed = jam.find((t) => t.id === "amb-e-1");
brokenSeed.breakdownIn = 0;
const tailer = jam.find((t) => t.id === "amb-e-2");
tailer.x = brokenSeed.x - tailer.length - 80;
tailer.passCooldown = Infinity; // this scenario is about queueing, not overtaking
let sawStop = false, sawHonk = false, sawTow = false, sawHook = false, cleared = false;
for (let step = 0; step < 30 * 90 && !cleared; step++) {
  const res = stepTruckTraffic(jam, 1 / 30, 1200, rand);
  jam = res.trucks;
  assertNoOverlap(jam);
  const broken = jam.find((t) => t.id === "amb-e-1");
  if (broken.broken && broken.v === 0) sawStop = true;
  if (res.honkIds.length > 0) sawHonk = true;
  const tow = jam.find((t) => t.kind === "tow");
  if (tow) sawTow = true;
  if (broken.towedBy) sawHook = true;
  if (sawHook && !tow && !broken.broken) cleared = true;
  for (const t of jam) assert.equal(t.kind === "tow" || t.length === ambientLength(t.containers.length), true);
}
assert.ok(sawStop, "broken truck stops");
assert.ok(sawHonk, "queued trucks honk once stuck");
assert.ok(sawTow && sawHook, "tow truck arrives and hooks the broken truck");
assert.ok(cleared, "tow leaves and the repaired truck rejoins traffic");

// 10c. Overtaking through the oncoming lane
const passScene = ({ oncomingGap, botchRoll, brokenLead = false }) => {
  const base = createAmbientTrucks(1200);
  const slow = { ...base.find((t) => t.id === "amb-w-1"), x: 700, v: brokenLead ? 0 : 28, desiredSpeed: 28, breakdownIn: Infinity, broken: brokenLead, phaseTimer: 0 };
  const fast = { ...base.find((t) => t.id === "amb-w-2"), v: 26, desiredSpeed: 64, breakdownIn: Infinity, passCooldown: 0 };
  fast.x = slow.x + slow.length + 40;
  const trucks = [slow, fast];
  if (oncomingGap !== undefined) {
    const onc = { ...base.find((t) => t.id === "amb-e-1"), v: 60, desiredSpeed: 60, breakdownIn: Infinity, passCooldown: Infinity };
    onc.x = fast.x - oncomingGap - onc.length;
    trucks.push(onc);
  }
  return { trucks, rand: () => botchRoll };
};
{
  let { trucks, rand: r } = passScene({ botchRoll: 0.99 });
  let passed = false;
  for (let s = 0; s < 30 * 30 && !passed; s++) {
    trucks = stepTruckTraffic(trucks, 1 / 30, 1200, r).trucks;
    assertNoOverlap(trucks);
    const [slow, fast] = ["amb-w-1", "amb-w-2"].map((id) => trucks.find((t) => t.id === id));
    passed = !fast.passing && fast.x + fast.length + MIN_TRUCK_GAP <= slow.x;
  }
  assert.ok(passed, "fast truck overtakes a slow one on a clear road and merges back ahead");
}
{
  let { trucks, rand: r } = passScene({ oncomingGap: 220, botchRoll: 0.99 });
  for (let s = 0; s < 30 * 2; s++) {
    trucks = stepTruckTraffic(trucks, 1 / 30, 1200, r).trucks;
    assert.ok(!trucks.find((t) => t.id === "amb-w-2").passing, "never pulls out into close oncoming traffic");
  }
}
{
  let { trucks, rand: r } = passScene({ oncomingGap: 520, botchRoll: 0.01, brokenLead: true });
  let botched = false, oncomingStopped = false, honked = false, settled = false;
  for (let s = 0; s < 30 * 40 && !settled; s++) {
    const res = stepTruckTraffic(trucks, 1 / 30, 1200, r);
    trucks = res.trucks;
    assertNoOverlap(trucks);
    const fast = trucks.find((t) => t.id === "amb-w-2");
    const onc = trucks.find((t) => t.id === "amb-e-1");
    if (fast.passing?.botched) botched = true;
    if (botched && onc.v < 10) oncomingStopped = true;
    if (res.honkIds.length > 0) honked = true;
    settled = botched && oncomingStopped && !fast.passing;
  }
  assert.ok(botched && oncomingStopped, "a misjudged pass forces oncoming traffic to stop");
  assert.ok(settled, "the botched overtaker gets back into its lane (no permanent deadlock)");
  assert.ok(honked, "the jam from a botched pass gets honked at");
}
assert.equal(ambientTruckCount(0), 2);
assert.equal(ambientTruckCount(30), 7);
assert.equal(ambientTruckCount(500), 10);
{
  const grown = setAmbientTarget(createAmbientTrucks(1200), 7, 1200);
  assert.equal(grown.filter((t) => t.kind === "ambient" && !t.retiring).length, 7, "fleet grows to target");
  assertNoOverlap(grown);
  const shrunk = setAmbientTarget(grown, 3, 1200);
  assert.equal(shrunk.filter((t) => !t.retiring).length, 3, "extra trucks retire instead of vanishing");
  assert.equal(shrunk.length, 7);
}

// 11. PDF & WebP classification + Firestore security rules schema alignment
assert.equal(isImageFile({ type: "", name: "poster.webp" }), true, ".webp with empty browser mime is still image");
assert.equal(isImageFile({ type: "image/webp", name: "clip" }), true);
assert.equal(isImageFile({ type: "application/pdf", name: "spec.pdf" }), false);
assert.equal(inferMimeType({ type: "", name: "spec.PDF" }), "application/pdf");
assert.equal(inferMimeType({ type: "", name: "hero.webp" }), "image/webp");

const rulesSource = fs.readFileSync(new URL("../firestore.rules", import.meta.url), "utf8");
for (const requiredToken of [
  "'file'",
  "'mimeType'",
  "'fileSize'",
  "'textExcerpt'",
  "'suggestedTags'",
  "'notes'",
  "'extraImages'",
  "'originLocation'",
  "'foundLocation'",
]) {
  assert.ok(
    rulesSource.includes(requiredToken),
    `firestore.rules must allow ${requiredToken} so PDF/WebP/file/multi-image/location uploads never get rejected`
  );
}
assert.ok(
  !rulesSource.includes("validNullableString(") && !rulesSource.includes("isValidCargoLocation("),
  "firestore.rules must stay flat so macro-inlined CEL helpers never exceed Firestore's 1,000-expression evaluation cap"
);

// 11b. Multi-image cargo bundle: add, promote cover, remove cover, companion thumb paths, and search
{
  const baseImg = item("bundle", ["ship"], {
    storagePath: "users/u1/cargo/bundle/original.png",
    downloadUrl: "https://example.com/original.png",
    thumbUrl: "https://example.com/thumb.webp",
    fileName: "front-elevation.png",
    mimeType: "image/png",
    fileSize: 1200,
    width: 1000,
    height: 800,
  });
  const extra1 = {
    id: "img-1",
    storagePath: "users/u1/cargo/bundle/img-1.jpg",
    downloadUrl: "https://example.com/img-1.jpg",
    thumbUrl: "https://example.com/img-1-thumb.webp",
    fileName: "back-detail.jpg",
    mimeType: "image/jpeg",
    fileSize: 900,
    width: 800,
    height: 800,
  };
  const extra2 = {
    id: "img-2",
    storagePath: "users/u1/cargo/bundle/img-2.webp",
    downloadUrl: "https://example.com/img-2.webp",
    thumbUrl: "https://example.com/img-2-thumb.webp",
    fileName: "section-cut.webp",
    mimeType: "image/webp",
    fileSize: 700,
    width: 1200,
    height: 600,
  };

  const withExtras = applyCargoImages(baseImg, [...getCargoImages(baseImg), extra1, extra2]);
  assert.equal(getCargoImages(withExtras).length, 3, "bundle holds primary + 2 extra images");
  assert.equal(withExtras.fileName, "front-elevation.png");
  assert.equal(withExtras.extraImages.length, 2);

  // Search finds the bundled item by an extra image's filename too
  const extraSearchHits = filterAndRankCargo([withExtras], crates, { ...NO_FILTERS, query: "section-cut" });
  assert.equal(extraSearchHits.length, 1, "global search indexes extra image filenames");

  // Promoting extra2 to cover preserves all 3 images and assigns a non-'primary' id to the former cover
  const slides = getCargoImages(withExtras);
  const promoted = applyCargoImages(withExtras, [slides[2], slides[0], slides[1]]);
  assert.equal(promoted.storagePath, "users/u1/cargo/bundle/img-2.webp");
  assert.equal(promoted.extraImages.length, 2);
  assert.notEqual(promoted.extraImages[0].id, "primary");

  // Removing the cover promotes the next image cleanly
  const afterRemoveCover = applyCargoImages(promoted, getCargoImages(promoted).slice(1));
  assert.equal(getCargoImages(afterRemoveCover).length, 2);
  assert.equal(afterRemoveCover.storagePath, "users/u1/cargo/bundle/original.png");

  assert.equal(thumbStoragePathFor("users/u1/cargo/bundle/original.png"), "users/u1/cargo/bundle/thumb.webp");
  assert.equal(thumbStoragePathFor("users/u1/cargo/bundle/img-1.jpg"), "users/u1/cargo/bundle/img-1-thumb.webp");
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

// Sea: riders sample the painted surface; near water is livelier, big hulls ride out chop
{
  let nearMax = 0, farMax = 0, shipRoll = 0, dinghyRoll = 0;
  for (let t = 0; t < 90; t += 0.23) {
    for (const x of [40, 333, 777, 1250]) {
      nearMax = Math.max(nearMax, Math.abs(surfaceHeight(x, 0.95, t)));
      farMax = Math.max(farMax, Math.abs(surfaceHeight(x, 0.12, t)));
      shipRoll = Math.max(shipRoll, Math.abs(surfaceAt(x, 0.6, t, 140).roll));
      dinghyRoll = Math.max(dinghyRoll, Math.abs(surfaceAt(x, 0.6, t, 24).roll));
      const { heave } = surfaceAt(x, 0.6, t, 140);
      assert.ok(Math.abs(heave) < 9, "heave stays within a few px");
    }
  }
  assert.ok(farMax < nearMax * 0.6, "waves shrink toward the horizon");
  assert.ok(shipRoll < 6 && shipRoll < dinghyRoll, "a long hull rolls gently and less than a small float");
  assert.ok(perspective(0) < perspective(1));
}

// 13. Inline & social-media video playback resolution
{
  const yt = resolveVideoUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s");
  assert.equal(yt?.kind, "iframe");
  assert.equal(yt?.src, "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0&playsinline=1&start=90");
  assert.equal(yt?.aspect, "16/9");
  assert.equal(yt?.thumbUrl, "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg");

  const ytShort = resolveVideoUrl("https://youtube.com/shorts/abcDEF12345");
  assert.equal(ytShort?.aspect, "9/16");

  const vimeoPrivate = resolveVideoUrl("https://vimeo.com/76979871/a1b2c3d4");
  assert.equal(vimeoPrivate?.src, "https://player.vimeo.com/video/76979871?h=a1b2c3d4");

  const tiktok = resolveVideoUrl("https://www.tiktok.com/@scout2015/video/6718335390845095173");
  assert.equal(tiktok?.src, "https://www.tiktok.com/player/v1/6718335390845095173?music_info=1&description=1&rel=0");
  assert.equal(tiktok?.aspect, "9/16");
  assert.equal(
    isPlayableVideoItem(item("tt-short", [], { kind: "link", sourceUrl: "https://vm.tiktok.com/ZM12345/" })),
    true,
    "short TikTok share URLs get video play badge"
  );

  const igReel = resolveVideoUrl("https://www.instagram.com/somecreator/reels/C9xyz_12/?igsh=foo");
  assert.equal(igReel?.src, "https://www.instagram.com/reel/C9xyz_12/embed/");
  assert.equal(igReel?.aspect, "9/16");
  assert.equal(resolveVideoUrl("https://www.instagram.com/p/C9photo/"), null, "IG /p/ excluded from dock video badge by default");
  assert.equal(
    resolveVideoUrl("https://www.instagram.com/p/C9post/", { includePostEmbeds: true })?.src,
    "https://www.instagram.com/p/C9post/embed/"
  );

  assert.equal(extractXStatusId("https://x.com/jack/status/20"), "20");
  assert.equal(resolveVideoUrl("https://x.com/user/status/999/video/1")?.provider, "X");
  assert.equal(resolveVideoUrl("https://x.com/user/status/999"), null, "plain X status waits for fxtwitter video check");

  const fbReel = resolveVideoUrl("https://www.facebook.com/reel/1234567890/");
  assert.equal(fbReel?.provider, "Facebook");
  assert.equal(fbReel?.aspect, "9/16");

  const gifv = resolveVideoUrl("https://i.imgur.com/demo123.gifv");
  assert.equal(gifv?.kind, "video");
  assert.equal(gifv?.src, "https://i.imgur.com/demo123.mp4");

  const directMp4 = resolveVideoUrl("https://cdn.dribbble.com/userupload/123/file/original-abc.mp4");
  assert.equal(directMp4?.kind, "video");

  const uploadedVid = item("vid1", [], {
    kind: "file",
    mimeType: "video/mp4",
    fileName: "reel.mp4",
    downloadUrl: "https://storage.googleapis.com/demo/reel.mp4",
    thumbUrl: "https://storage.googleapis.com/demo/thumb.webp",
    width: 720,
    height: 1280,
  });
  assert.equal(resolveCargoVideo(uploadedVid)?.kind, "video");
  assert.equal(resolveCargoVideo(uploadedVid)?.aspect, "9/16");
  assert.equal(browserPreviewUrl(uploadedVid), "https://storage.googleapis.com/demo/thumb.webp", "uploaded video keeps its poster thumb");
  assert.equal(
    browserPreviewUrl(item("yt-link", [], { kind: "link", sourceUrl: "https://youtu.be/dQw4w9WgXcQ" })),
    "https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg",
    "YouTube link falls back to deterministic HQ thumbnail"
  );
  assert.equal(resolveVideoUrl("https://nytimes.com/2026/12/01/design/article.html"), null);
}

// 13b. Broken images: every preview has a next-best URL, and remote previews get copied into Storage
{
  const stored = "https://firebasestorage.googleapis.com/v0/b/demo/o/thumb.webp?alt=media&token=x";
  const remote = "https://scontent.cdninstagram.com/v/photo.jpg?oe=EXPIRED";
  assert.equal(isStoredImageUrl(stored), true);
  assert.equal(isStoredImageUrl(remote), false);
  assert.equal(isStoredImageUrl("https://firebasestorage.googleapis.com.evil.test/a.jpg"), false);

  const link = item("ig", [], { kind: "link", sourceUrl: "https://instagram.com/p/abc", linkMeta: { previewImage: remote } });
  assert.deepEqual(remotePreviewsToStore(link), [remote], "a remote link preview needs a stored copy");
  const copied = { ...link, thumbUrl: stored };
  assert.deepEqual(remotePreviewsToStore(copied), [], "a stored copy is not copied again");
  assert.deepEqual(previewCandidates(copied), [stored, remote], "the stored copy is shown first");

  const photo = item("p", [], { kind: "image", thumbUrl: stored, downloadUrl: "https://example.com/original.jpg" });
  assert.deepEqual(previewCandidates(photo), [stored, "https://example.com/original.jpg"], "a dead thumbnail falls back to the original");
  assert.deepEqual(cargoImageFullUrls(photo), ["https://example.com/original.jpg", stored]);
  assert.deepEqual(remotePreviewsToStore(photo), [], "uploaded photos are already stored");
}

// 14. World Ports Atlas: projection, bilingual gazetteer, coordinate clustering, routes & location filtering
{
  assert.equal(projectPoint(0, 0).x, MAP_W / 2);
  assert.equal(projectPoint(82, -180).x, 0);
  assert.equal(projectPoint(82, -180).y, 0);
  assert.equal(projectPoint(-60, 180).y, MAP_H);
  assert.equal(formatCoordsDMS(32.0853, 34.7818), "32°05'N 34°47'E");
  assert.ok(getWorldLandmassPaths().length >= 20, "world atlas projects major continents and islands");

  const tokyo = resolveKnownLocation("טוקיו");
  const zurichEn = resolveKnownLocation("Zurich");
  const zurichHe = resolveKnownLocation("ציריך");
  const telAviv = resolveKnownLocation("תל אביב");
  assert.ok(tokyo?.lat && Math.abs(tokyo.lat - 35.6762) < 0.2, "Hebrew Tokyo resolves coordinates offline");
  assert.ok(zurichEn?.lat && zurichHe?.lat, "EN and HE Zurich both resolve coordinates");

  const atlasItems = [
    item("swiss-1", ["ship"], { originLocation: zurichHe, foundLocation: telAviv }),
    item("swiss-2", ["ship"], { originLocation: zurichEn }),
    item("jp-poster", [], {
      originLocation: tokyo,
      foundLocation: telAviv,
    }),
    item("custom-studio", [], {
      foundLocation: { label: "שוק הפשפשים יפו", country: null, lat: null, lng: null },
    }),
  ];

  const ports = aggregateWorldPorts(atlasItems);
  const zurichPort = ports.find((p) => p.originItemIds.includes("swiss-1"));
  assert.ok(zurichPort && zurichPort.originItemIds.includes("swiss-2"), "EN and HE Zurich merge into one port by coordinates");
  assert.ok(ports.some((p) => p.allItemIds.includes("custom-studio")), "custom non-geocoded location is preserved in port list");

  const routes = buildShippingRoutes(atlasItems, ports);
  assert.equal(routes.length, 2, "two distinct origin->found shipping routes (Zurich->TLV and Tokyo->TLV)");
  assert.ok(routes[0].pathD.startsWith("M ") && routes[0].pathD.includes(" Q "), "shipping route builds curved SVG Bezier arc");

  // Filtering by Hebrew 'ציריך' matches both Hebrew & English Zurich items via coordinate proximity
  const zurichFiltered = filterAndRankCargo(atlasItems, crates, { ...NO_FILTERS, location: "ציריך, שווייץ" });
  assert.deepEqual(zurichFiltered.map((i) => i.id).sort(), ["swiss-1", "swiss-2"]);

  // Keyword search finds items by origin/found location label too
  const tokyoSearch = filterAndRankCargo(atlasItems, crates, { ...NO_FILTERS, query: "טוקיו" });
  assert.deepEqual(tokyoSearch.map((i) => i.id), ["jp-poster"]);

  // 14b. Interactive map zoom, pan, cursor-anchored zoom & smaller-section port separation
  const tlvPt = projectPoint(telAviv.lat, telAviv.lng);
  const tlvRound = unprojectPoint(tlvPt.x, tlvPt.y);
  assert.ok(Math.abs(tlvRound.lat - telAviv.lat) < 0.05 && Math.abs(tlvRound.lng - telAviv.lng) < 0.05, "unprojectPoint inverts projectPoint");

  // Zooming around an off-center cursor keeps the exact world point under that cursor stationary
  const anchorFx = 0.78, anchorFy = 0.32;
  const baseVp = clampMapViewport(DEFAULT_MAP_VIEWPORT);
  const worldUnderCursorX = baseVp.vx + anchorFx * baseVp.vw;
  const worldUnderCursorY = baseVp.vy + anchorFy * baseVp.vh;
  const zoomedVp = zoomMapAroundPoint(baseVp, 6, anchorFx, anchorFy);
  assert.ok(
    Math.abs(zoomedVp.vx + anchorFx * zoomedVp.vw - worldUnderCursorX) < 0.01 &&
      Math.abs(zoomedVp.vy + anchorFy * zoomedVp.vh - worldUnderCursorY) < 0.01,
    "cursor-anchored zoom keeps world point pinned under pointer"
  );

  // Panning clamps cleanly at map edges even on extreme drag
  const clampedExtreme = panMapByFraction(zoomMapAroundPoint(DEFAULT_MAP_VIEWPORT, MAX_MAP_ZOOM + 20), 99, -99);
  assert.equal(clampedExtreme.zoom, MAX_MAP_ZOOM);
  assert.ok(clampedExtreme.vx >= 0 && clampedExtreme.vy >= 0);
  assert.ok(clampedExtreme.vx + clampedExtreme.vw <= MAP_W + 1e-6 && clampedExtreme.vy + clampedExtreme.vh <= MAP_H + 1e-6);

  // Nearby cities/districts (Tel Aviv, Jaffa, Holon) stay distinct ports when entering smaller map sections
  const holon = resolveKnownLocation("חולון");
  const jaffa = resolveKnownLocation("יפו");
  const localPorts = aggregateWorldPorts([
    item("tlv-1", [], { foundLocation: telAviv }),
    item("holon-1", [], { foundLocation: holon }),
    item("jaffa-1", [], { foundLocation: jaffa }),
  ]);
  assert.equal(localPorts.length, 3, "Tel Aviv, Jaffa, and Holon remain distinct ports on zoomed-in map");

  const israelRegion = MAP_REGION_PRESETS.find((r) => r.id === "israel").viewport;
  assert.equal(isPointInViewport(tlvPt.x, tlvPt.y, israelRegion), true, "Israel preset frames Tel Aviv");
  const tokyoPt = projectPoint(tokyo.lat, tokyo.lng);
  assert.equal(isPointInViewport(tokyoPt.x, tokyoPt.y, israelRegion), false, "Israel preset excludes distant ports");

  const hiResAsset = JSON.parse(fs.readFileSync(new URL("../public/world-50m.json", import.meta.url), "utf8"));
  assert.ok(hiResAsset.landPath.length > 100000 && hiResAsset.borderPath.length > 20000, "1:50m world coastline & border asset present");
}

const exportIdea = {
  status: "draft",
  completedAt: null,
  updatedAt: 1,
  title: "  ",
  body: "x",
  tags: ["  ", "נמל"],
  tasks: [{ id: "a", text: "לצייר", createdAt: 1, completedAt: null }],
  attachments: [],
  cargoIds: ["c1", "c1"],
  binId: null,
  createdAt: 1,
};
const markedDone = applyIdeaStatus(exportIdea, "done", 50);
assert.equal(markedDone.completedAt, 50);
assert.equal(applyIdeaStatus(markedDone, "done", 80).completedAt, 50);
assert.equal(applyIdeaStatus(markedDone, "active", 90).completedAt, null);
const checked = toggleExportTask(exportIdea.tasks, "a", 10);
assert.equal(checked[0].completedAt, 10);
assert.equal(checked[0].createdAt, 1);
assert.equal(toggleExportTask(checked, "a", 20)[0].completedAt, null);
assert.equal(clampIdea(exportIdea).title, "רעיון");
assert.deepEqual(clampIdea({ ...exportIdea, title: "רעיון", cargoIds: ["c1", "c1"] }).cargoIds, ["c1"]);
assert.equal(
  ideasForPlace(
    [
      { ...exportIdea, id: "1", title: "א", binId: "box", updatedAt: 2 },
      { ...exportIdea, id: "2", title: "ב", binId: null, updatedAt: 3 },
    ],
    "box"
  ).length,
  1
);

const washTiles = collectWashTiles([
  item("cover", [], {
    title: "גג",
    thumbUrl: "https://example.com/a.jpg",
    width: 400,
    height: 800,
    extraImages: [
      { id: "extra", storagePath: null, downloadUrl: null, thumbUrl: "https://example.com/b.jpg", fileName: null, mimeType: "image/jpeg", fileSize: null, width: 300, height: 200 },
      { id: "dup", storagePath: null, downloadUrl: null, thumbUrl: "https://example.com/a.jpg", fileName: null, mimeType: "image/jpeg", fileSize: null, width: null, height: null },
    ],
  }),
  item("pdf", [], { kind: "file", thumbUrl: "https://example.com/nope.jpg" }),
  item("quote", [], { kind: "quote" }),
]);
assert.equal(washTiles.length, 2, "wash keeps distinct images and skips files");
assert.equal(washTiles[0].itemId, "cover");
assert.equal(washTiles[1].src, "https://example.com/b.jpg");
assert.equal(washTiles[0].h, 800);
const washOrder = [1, 2, 3, 4, 5, 6, 7, 8];
const washed = shuffleTiles(washOrder, 7);
assert.equal(washed.length, washOrder.length);
assert.notDeepEqual(washed, washOrder);
assert.deepEqual(shuffleTiles(washOrder, 7), washed, "wash shuffle is stable for a seed");
assert.deepEqual([...washed].sort((a, b) => a - b), washOrder);

// Shift log: tonnage, streak, quota and badges
{
  const noon = new Date(2026, 11, 19, 12).getTime();
  const day = 86_400_000;
  const it = (id, crateIds) => ({ id, crateIds, synthetic: false });
  const stows = { [dayKey(noon)]: 25, [dayKey(noon - day)]: 3, [dayKey(noon - 3 * day)]: 1 };
  const idea = {
    id: "i", status: "done", completedAt: noon - day,
    tasks: [{ id: "t", completedAt: noon }, { id: "u", completedAt: null }],
  };
  const s = summarizeShift([it("a", ["c"]), it("b", []), { ...it("x", []), synthetic: true }], [idea], stows, noon);
  assert.equal(s.today.points, 25 * 2 + 10);
  assert.ok(s.today.points >= DAILY_GOAL);
  assert.equal(s.streak, 2);
  assert.equal(s.total, 1 * 2 + 10 + 40);
  assert.equal(s.unsortedCount, 1);
  assert.ok(s.earned.has("daily-goal") && s.earned.has("first-idea") && !s.earned.has("clear-quay"));
  const quiet = summarizeShift([], [], { [dayKey(noon - day)]: 1 }, noon);
  assert.equal(quiet.streak, 1);
  assert.equal(quiet.streakAtRisk, true);
  assert.deepEqual(mergeDays({ a: 2, b: 1 }, { a: 1, c: 4 }), { a: 2, b: 1, c: 4 });
}

console.log("✓ Dock self-checks passed (shift log, hierarchy, multi-stow, used tags & names, truck physics, swell, video embeds, world ports atlas, PDF/WebP/smart-tag rules, export ideas, wash grid).");
