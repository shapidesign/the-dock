import assert from "node:assert/strict";
import {
  canHoldChildren,
  classifyClipboardText,
  cosineSimilarity,
  deterministicFeatureVector,
  fileBadge,
  filterAndRankCargo,
  getCrateDepth,
  getCratePath,
  getDescendantCrateIds,
  hexToColorFamily,
  scoreCargoProximity,
  normalizeSuggestedTags,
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

// 2. One item stowed in two places shows under both
const items = [item("shared", ["package", "other-ship"]), item("loose", [])];
const inShip = filterAndRankCargo(items, crates, { ...NO_FILTERS, crateId: "ship" });
const inOther = filterAndRankCargo(items, crates, { ...NO_FILTERS, crateId: "other-ship" });
assert.ok(inShip.some((i) => i.id === "shared"), "shared item under ship subtree");
assert.ok(inOther.some((i) => i.id === "shared"), "shared item under other ship");
assert.ok(!inShip.some((i) => i.id === "loose"));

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

console.log("✓ Dock self-checks passed (4-level depth cap, multi-stow, tag colors, search, proximity, file badges).");
