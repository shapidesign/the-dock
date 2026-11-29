import assert from "node:assert/strict";
import {
  classifyClipboardText,
  cosineSimilarity,
  deterministicFeatureVector,
  filterAndRankCargo,
  getCratePath,
  getDescendantCrateIds,
  hexToColorFamily,
  primaryBilingualLabel,
  scoreCargoProximity,
  truncateSmart,
} from "../src/lib/dock-utils.ts";
import { STARTER_CRATES, STARTER_ITEMS } from "../src/lib/starter-cargo.ts";

// 1. Recursive crate & sub-crate resolution
const industrialDescendants = getDescendantCrateIds(
  STARTER_CRATES,
  "crate-industrial"
);
assert.equal(
  industrialDescendants.includes("crate-industrial"),
  true,
  "Root crate included"
);
assert.equal(
  industrialDescendants.includes("crate-braun"),
  true,
  "Braun sub-crate resolved"
);
assert.equal(
  industrialDescendants.includes("crate-audio"),
  true,
  "Modular Audio sub-crate resolved"
);
assert.equal(
  industrialDescendants.includes("crate-swiss"),
  false,
  "Unrelated crate excluded"
);

// 2. Crate breadcrumb trail
const braunTrail = getCratePath(STARTER_CRATES, "crate-braun");
assert.deepEqual(
  braunTrail.map((c) => c.id),
  ["crate-industrial", "crate-braun"],
  "Breadcrumb should trace root -> nested sub-crate"
);

// 3. Clipboard classification (URL vs Quote)
assert.deepEqual(classifyClipboardText("  https://coolshap.es/  "), {
  kind: "link",
  url: "https://coolshap.es/",
});
assert.deepEqual(classifyClipboardText("Less, but better — Dieter Rams"), {
  kind: "quote",
  text: "Less, but better — Dieter Rams",
});
assert.equal(classifyClipboardText("   "), null);

// 4. Perceptual hex color family classification
assert.equal(hexToColorFamily("#F96928"), "warm");
assert.equal(hexToColorFamily("#FAF675"), "yellow");
assert.equal(hexToColorFamily("#1DB936"), "green");
assert.equal(hexToColorFamily("#6878F6"), "cool");
assert.equal(hexToColorFamily("#121418"), "mono");

// 5. 768-dim vector & proximity search ranking
const vPosterA = deterministicFeatureVector("Swiss typographic grid concert poster", 768);
const vPosterB = deterministicFeatureVector("Zurich Swiss grid exhibition poster", 768);
const vChair = deterministicFeatureVector("Alpine timber armchair furniture", 768);
assert.equal(vPosterA.length, 768);
assert.ok(
  cosineSimilarity(vPosterA, vPosterB) > cosineSimilarity(vPosterA, vChair),
  "Semantically related design descriptions must score higher cosine similarity"
);

const ramsRadio = STARTER_ITEMS.find((i) => i.id === "item-pocket-radio");
const ramsQuote = STARTER_ITEMS.find((i) => i.id === "item-rams-quote");
const vaultArch = STARTER_ITEMS.find((i) => i.id === "item-harbor-vault");
assert.ok(ramsRadio && ramsQuote && vaultArch);
assert.ok(
  scoreCargoProximity(ramsRadio, ramsQuote) >
    scoreCargoProximity(ramsRadio, vaultArch),
  "Proximity engine should rank Dieter Rams functionalism quote closer to T3 radio than concrete vault"
);

// 5b. Hebrew + Bilingual 768-dim vector & search check
const vHebPosterA = deterministicFeatureVector("כרזת קונצרט גריד שוויצרי טיפוגרפיה", 768);
const vHebPosterB = deterministicFeatureVector("גריד שוויצרי כרזת תערוכה טיפוגרפיה", 768);
const vHebVault = deterministicFeatureVector("קמרון בטון חשוף אדריכלות אלפינית", 768);
assert.ok(
  cosineSimilarity(vHebPosterA, vHebPosterB) > cosineSimilarity(vHebPosterA, vHebVault),
  "Hebrew design descriptions must produce higher cosine similarity for related terms"
);

// 6. Advanced Search filtering (recursive sub-crates + tag match + proximity mode)
const industrialFiltered = filterAndRankCargo(STARTER_ITEMS, STARTER_CRATES, {
  query: "",
  kinds: [],
  crateId: "crate-industrial",
  includeSubcrates: true,
  creatorName: null,
  tags: [],
  tagMatchMode: "all",
  colorFamily: null,
  dateRange: "all",
  proximityAnchorId: null,
  semanticMode: false,
});
assert.ok(
  industrialFiltered.some((i) => i.id === "item-modular-synth"),
  "Filtering parent crate with includeSubcrates=true must include child sub-crate items"
);

// 7. BiDi-safe smart truncation & primary bilingual label extraction
assert.equal(
  truncateSmart(
    "הפרטים אינם רק פרטים — הם אלה שיוצרים את העיצוב. · The details are not the details. They make the design.",
    58
  ),
  "הפרטים אינם רק פרטים — הם אלה שיוצרים את העיצוב."
);
assert.equal(
  primaryBilingualLabel("עיצוב תעשייתי · Industrial"),
  "עיצוב תעשייתי"
);

console.log("✓ All Dock self-checks passed (sub-crates, clipboard, color families, 768d vectors, BiDi truncation, proximity & advanced filters).");
