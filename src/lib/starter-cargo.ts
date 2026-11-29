import type { CargoItem, Crate, Person } from "./types.ts";
import { buildSearchTokens, deterministicFeatureVector } from "./dock-utils.ts";

function svgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

const PLATE_TONHALLE = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
  <rect width="900" height="1200" fill="#121418"/>
  <circle cx="90" cy="640" r="220" fill="none" stroke="#F4F5F7" stroke-width="34"/>
  <circle cx="90" cy="640" r="340" fill="none" stroke="#6878F6" stroke-width="34"/>
  <circle cx="90" cy="640" r="460" fill="none" stroke="#F96928" stroke-width="34"/>
  <circle cx="90" cy="640" r="580" fill="none" stroke="#DBFA38" stroke-width="22"/>
  <rect x="72" y="84" width="240" height="14" fill="#F4F5F7"/>
  <rect x="72" y="116" width="150" height="14" fill="#F96928"/>
  <rect x="72" y="1068" width="756" height="4" fill="#2B313F"/>
</svg>
`);

const PLATE_POCKET_RADIO = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
  <rect width="1000" height="1000" fill="#1B1E24"/>
  <rect x="210" y="130" width="580" height="740" rx="56" fill="#CFCBC4"/>
  <rect x="260" y="185" width="480" height="310" rx="22" fill="#BDB8B0"/>
  <g fill="#181A1F">
    <circle cx="330" cy="255" r="7"/><circle cx="380" cy="255" r="7"/><circle cx="430" cy="255" r="7"/><circle cx="480" cy="255" r="7"/><circle cx="530" cy="255" r="7"/><circle cx="580" cy="255" r="7"/><circle cx="630" cy="255" r="7"/><circle cx="670" cy="255" r="7"/>
    <circle cx="330" cy="305" r="7"/><circle cx="380" cy="305" r="7"/><circle cx="430" cy="305" r="7"/><circle cx="480" cy="305" r="7"/><circle cx="530" cy="305" r="7"/><circle cx="580" cy="305" r="7"/><circle cx="630" cy="305" r="7"/><circle cx="670" cy="305" r="7"/>
    <circle cx="330" cy="355" r="7"/><circle cx="380" cy="355" r="7"/><circle cx="430" cy="355" r="7"/><circle cx="480" cy="355" r="7"/><circle cx="530" cy="355" r="7"/><circle cx="580" cy="355" r="7"/><circle cx="630" cy="355" r="7"/><circle cx="670" cy="355" r="7"/>
    <circle cx="330" cy="405" r="7"/><circle cx="380" cy="405" r="7"/><circle cx="430" cy="405" r="7"/><circle cx="480" cy="405" r="7"/><circle cx="530" cy="405" r="7"/><circle cx="580" cy="405" r="7"/><circle cx="630" cy="405" r="7"/><circle cx="670" cy="405" r="7"/>
  </g>
  <circle cx="500" cy="675" r="118" fill="#181A1F"/>
  <circle cx="500" cy="675" r="92" fill="#EFECE6"/>
  <line x1="500" y1="590" x2="500" y2="635" stroke="#F96928" stroke-width="10" stroke-linecap="round"/>
  <circle cx="290" cy="560" r="16" fill="#1DB936"/>
</svg>
`);

const PLATE_HARBOR_VAULT = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="820" viewBox="0 0 1100 820">
  <rect width="1100" height="820" fill="#0F1216"/>
  <path d="M90 730V180h920v550H770V410c0-121.5-98.5-220-220-220s-220 98.5-220 220v320H90Z" fill="#6AB19B"/>
  <path d="M330 730V410c0-121.5 98.5-220 220-220 42 0 81 12 114 32-72 34-122 107-122 192v316H330Z" fill="#182220"/>
  <circle cx="645" cy="355" r="46" fill="#FAF675"/>
  <rect x="90" y="730" width="920" height="24" fill="#242628"/>
</svg>
`);

const PLATE_MODULAR_SYNTH = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <rect width="1200" height="800" fill="#14161B"/>
  <rect x="80" y="80" width="1040" height="640" rx="28" fill="#1E222B" stroke="#343B4A" stroke-width="6"/>
  <circle cx="260" cy="260" r="78" fill="#F96928"/>
  <circle cx="260" cy="260" r="14" fill="#090A0C"/>
  <circle cx="500" cy="260" r="78" fill="#DBFA38"/>
  <circle cx="500" cy="260" r="14" fill="#090A0C"/>
  <circle cx="740" cy="260" r="78" fill="#6878F6"/>
  <circle cx="740" cy="260" r="14" fill="#090A0C"/>
  <rect x="900" y="182" width="130" height="156" rx="18" fill="#090A0C"/>
  <path d="M920 290 Q950 200 965 260 T1010 230" fill="none" stroke="#1DB936" stroke-width="8" stroke-linecap="round"/>
  <g fill="#F4F5F7">
    <circle cx="220" cy="520" r="24"/><circle cx="330" cy="520" r="24"/><circle cx="440" cy="520" r="24"/><circle cx="550" cy="520" r="24"/>
    <circle cx="660" cy="520" r="24"/><circle cx="770" cy="520" r="24"/><circle cx="880" cy="520" r="24"/><circle cx="990" cy="520" r="24"/>
  </g>
  <path d="M220 520 C220 670 660 670 660 520" fill="none" stroke="#FF6B3D" stroke-width="14" stroke-linecap="round"/>
  <path d="M440 520 C440 640 880 640 880 520" fill="none" stroke="#C6BAFF" stroke-width="14" stroke-linecap="round"/>
</svg>
`);

const PLATE_SIGNAL_TICKETS = svgDataUri(`
<svg xmlns="http://www.w3.org/2000/svg" width="960" height="960" viewBox="0 0 960 960">
  <rect width="960" height="960" fill="#0B0C0E"/>
  <rect x="90" y="90" width="360" height="360" rx="44" fill="#FF6B3D"/>
  <rect x="510" y="90" width="360" height="360" rx="44" fill="#C6BAFF"/>
  <rect x="90" y="510" width="360" height="360" rx="44" fill="#FAF675"/>
  <rect x="510" y="510" width="360" height="360" rx="44" fill="#1DB936"/>
  <circle cx="270" cy="270" r="88" fill="#0B0C0E"/>
  <path d="M690 165 L775 355 H605 Z" fill="#0B0C0E"/>
  <rect x="185" y="605" width="170" height="170" rx="28" fill="#0B0C0E"/>
  <circle cx="690" cy="690" r="42" fill="#0B0C0E"/>
</svg>
`);

const BASE_TIME = 1764000000000;

export const STARTER_CRATES: Crate[] = [
  {
    id: "crate-industrial",
    name: "עיצוב תעשייתי · Industrial",
    parentId: null,
    color: "orange",
    shape: "container",
    order: 0,
    createdAt: BASE_TIME - 90000,
    updatedAt: BASE_TIME - 90000,
  },
  {
    id: "crate-braun",
    name: "בראון ואולם · Braun & Ulm",
    parentId: "crate-industrial",
    color: "stone",
    shape: "camera",
    order: 1,
    createdAt: BASE_TIME - 85000,
    updatedAt: BASE_TIME - 85000,
  },
  {
    id: "crate-audio",
    name: "אודיו מודולרי · Modular Audio",
    parentId: "crate-industrial",
    color: "buoy",
    shape: "mic",
    order: 2,
    createdAt: BASE_TIME - 80000,
    updatedAt: BASE_TIME - 80000,
  },
  {
    id: "crate-swiss",
    name: "דפוס וגריד · Swiss & Print",
    parentId: null,
    color: "cobalt",
    shape: "prism",
    order: 3,
    createdAt: BASE_TIME - 75000,
    updatedAt: BASE_TIME - 75000,
  },
  {
    id: "crate-posters",
    name: "כרזות קונצרטים · Posters",
    parentId: "crate-swiss",
    color: "coral",
    shape: "asterisk",
    order: 4,
    createdAt: BASE_TIME - 70000,
    updatedAt: BASE_TIME - 70000,
  },
  {
    id: "crate-spatial",
    name: "מרחב ובטון · Spatial",
    parentId: null,
    color: "sage",
    shape: "arch",
    order: 5,
    createdAt: BASE_TIME - 65000,
    updatedAt: BASE_TIME - 65000,
  },
  {
    id: "crate-reading",
    name: "ספרים וציטוטים · Reading",
    parentId: null,
    color: "lavender",
    shape: "books",
    order: 6,
    createdAt: BASE_TIME - 60000,
    updatedAt: BASE_TIME - 60000,
  },
];

export const STARTER_PEOPLE: Person[] = [
  {
    id: "person-rams",
    name: "דיטר ראמס · Dieter Rams",
    role: "מעצב תעשייתי · Industrial Designer",
    bio: "מעצב תעשייתי גרמני שעמד בראש מערך העיצוב של Braun ו־Vitsoe וניסח את עשרת העקרונות לעיצוב טוב.",
    externalUrl: "https://www.wikidata.org/wiki/Q76713",
    wikidataId: "Q76713",
    color: "orange",
    shape: "camera",
    tags: ["פונקציונליזם", "braun", "תעשייתי", "מינימליזם"],
    crateIds: ["crate-industrial", "crate-braun"],
    synthetic: true,
    createdAt: BASE_TIME - 50000,
    updatedAt: BASE_TIME - 50000,
  },
  {
    id: "person-jmb",
    name: "יוזף מילר־ברוקמן · Josef Müller-Brockmann",
    role: "מעצב גרפי וטיפוגרף · Swiss Typography",
    bio: "מחלוצי הסגנון הטיפוגרפי השוויצרי הבינלאומי, מערכות גריד מודולריות וכרזות קונצרטים גיאומטריות בציריך.",
    externalUrl: "https://www.wikidata.org/wiki/Q123520",
    wikidataId: "Q123520",
    color: "cobalt",
    shape: "prism",
    tags: ["גריד-שוויצרי", "טיפוגרפיה", "כרזות", "swiss-grid"],
    crateIds: ["crate-swiss", "crate-posters"],
    synthetic: true,
    createdAt: BASE_TIME - 48000,
    updatedAt: BASE_TIME - 48000,
  },
  {
    id: "person-perriand",
    name: "שרלוט פריאן · Charlotte Perriand",
    role: "אדריכלית ומעצבת רהיטים · Architect",
    bio: "אדריכלית ומעצבת צרפתייה שעיצבה פנים מודרניסטיים, פלדה צינורית ואדריכלות עץ ובטון אלפינית.",
    externalUrl: "https://www.wikidata.org/wiki/Q256708",
    wikidataId: "Q256708",
    color: "sage",
    shape: "arch",
    tags: ["מודרניזם", "אדריכלות", "ריהוט", "architecture"],
    crateIds: ["crate-spatial"],
    synthetic: true,
    createdAt: BASE_TIME - 46000,
    updatedAt: BASE_TIME - 46000,
  },
  {
    id: "person-hara",
    name: "קניה הארה · Kenya Hara",
    role: "מנהל אמנותי ואוצר · Art Director",
    bio: "מעצב גרפי יפני והמנהל האמנותי של MUJI, חוקר ריקות (Ku), נייר טקטילי ומערכות סימון חזותיות.",
    externalUrl: "https://www.wikidata.org/wiki/Q1140982",
    wikidataId: "Q1140982",
    color: "stone",
    shape: "clover",
    tags: ["יפן", "אריזה", "מערכת-שילוט", "editorial"],
    crateIds: ["crate-reading", "crate-swiss"],
    synthetic: true,
    createdAt: BASE_TIME - 44000,
    updatedAt: BASE_TIME - 44000,
  },
];

function hydrateStarterItem(
  partial: Omit<CargoItem, "searchTokens" | "vectorPreview">
): CargoItem {
  const summaryBlob = [
    partial.title,
    partial.quoteText,
    partial.aiSummary,
    partial.bookMeta?.author,
    ...partial.creatorNames,
    ...partial.tags,
  ]
    .filter(Boolean)
    .join(" ");

  return {
    ...partial,
    searchTokens: buildSearchTokens([
      partial.title,
      partial.quoteText,
      partial.aiSummary,
      ...partial.creatorNames,
      ...partial.tags,
    ]),
    vectorPreview: deterministicFeatureVector(summaryBlob, 768),
  };
}

export const STARTER_ITEMS: CargoItem[] = [
  hydrateStarterItem({
    id: "item-tonhalle-study",
    kind: "image",
    title: "קשתות אקוסטיות — מתווה כרזת קונצרט ציריך · Acoustic Arcs",
    creatorIds: ["person-jmb"],
    creatorNames: ["יוזף מילר־ברוקמן · Josef Müller-Brockmann"],
    sourceUrl: "https://www.wikidata.org/wiki/Q123520",
    tags: ["גריד-שוויצרי", "כרזות", "גיאומטריה", "swiss-grid", "poster"],
    crateIds: ["crate-swiss", "crate-posters"],
    downloadUrl: PLATE_TONHALLE,
    thumbUrl: PLATE_TONHALLE,
    fileName: "acoustic-arcs-zurich-study.svg",
    width: 900,
    height: 1200,
    dominantColors: ["#121418", "#6878F6", "#F96928", "#DBFA38"],
    aiSummary:
      "גיאומטריה קונסטרוקטיביסטית של כרזת קונצרט שוויצרית עם קשתות קונצנטריות בכחול קובלט, כתום איתות וצהוב מצוף על רקע אובסידיאן · Swiss concert poster concentric arcs.",
    synthetic: true,
    createdAt: BASE_TIME - 10000,
    updatedAt: BASE_TIME - 10000,
  }),
  hydrateStarterItem({
    id: "item-pocket-radio",
    kind: "image",
    title: "מקלט כיס T3 — חזית גריל מחורר · Pocket Receiver",
    creatorIds: ["person-rams"],
    creatorNames: ["דיטר ראמס · Dieter Rams"],
    sourceUrl: "https://www.wikidata.org/wiki/Q76713",
    tags: ["braun", "תעשייתי", "פונקציונליזם", "חוגה", "חומרה"],
    crateIds: ["crate-industrial", "crate-braun"],
    downloadUrl: PLATE_POCKET_RADIO,
    thumbUrl: PLATE_POCKET_RADIO,
    fileName: "t3-pocket-receiver-study.svg",
    width: 1000,
    height: 1000,
    dominantColors: ["#CFCBC4", "#1B1E24", "#F96928", "#1DB936"],
    aiSummary:
      "חזית רדיו כיס מינימליסטי בהשראת בראון עם מטריצת רמקול 8x4, גוף אבן חם ומחוון כתום בודד · Minimalist Braun T3 pocket radio elevation.",
    synthetic: true,
    createdAt: BASE_TIME - 9000,
    updatedAt: BASE_TIME - 9000,
  }),
  hydrateStarterItem({
    id: "item-rams-quote",
    kind: "quote",
    title: "עשרת העקרונות — פחות, אבל טוב יותר · Less, But Better",
    creatorIds: ["person-rams"],
    creatorNames: ["דיטר ראמס · Dieter Rams"],
    sourceUrl: null,
    tags: ["פונקציונליזם", "פילוסופיה", "מינימליזם", "industrial"],
    crateIds: ["crate-reading", "crate-braun"],
    quoteText:
      "עיצוב טוב הוא כמה שפחות עיצוב. פחות, אבל טוב יותר — משום שהוא מתרכז במהותי ואינו מעמיס על המוצר את המיותר.",
    dominantColors: ["#F96928", "#090A0C"],
    aiSummary:
      "אמירת היסוד של דיטר ראמס על איפוק, בהירות וניקיון צורני בעיצוב מוצר · Dieter Rams Less But Better.",
    synthetic: true,
    createdAt: BASE_TIME - 8200,
    updatedAt: BASE_TIME - 8200,
  }),
  hydrateStarterItem({
    id: "item-modular-synth",
    kind: "image",
    title: "פאנל מודולרי מערבי — משטח בקרה טקטילי · West-Coast Patchbay",
    creatorIds: [],
    creatorNames: ["דון בוכלה · Don Buchla"],
    sourceUrl: "https://www.wikidata.org/wiki/Q1239030",
    tags: ["מודולרי", "סינתיסייזר", "חומרה", "כפתורים", "modular"],
    crateIds: ["crate-industrial", "crate-audio"],
    downloadUrl: PLATE_MODULAR_SYNTH,
    thumbUrl: PLATE_MODULAR_SYNTH,
    fileName: "west-coast-patchbay-surface.svg",
    width: 1200,
    height: 800,
    dominantColors: ["#1E222B", "#F96928", "#DBFA38", "#6878F6"],
    aiSummary:
      "לוח בקרה של סינתיסייזר אנלוגי מודולרי עם חוגות בצבעי איתות, חלון אוסצילוסקופ וכבלי פאץ׳ · Analog modular synthesizer control panel.",
    synthetic: true,
    createdAt: BASE_TIME - 7400,
    updatedAt: BASE_TIME - 7400,
  }),
  hydrateStarterItem({
    id: "item-grid-systems-book",
    kind: "book",
    title: "מערכות גריד בעיצוב גרפי · Grid Systems in Graphic Design",
    creatorIds: ["person-jmb"],
    creatorNames: ["יוזף מילר־ברוקמן · Josef Müller-Brockmann"],
    sourceUrl: "https://openlibrary.org/works/OL4282871W",
    tags: ["גריד-שוויצרי", "טיפוגרפיה", "מערכת-עיתון", "ספר"],
    crateIds: ["crate-reading", "crate-swiss"],
    bookMeta: {
      author: "Josef Müller-Brockmann",
      year: "1981",
      isbn: "9783721201451",
      coverUrl: null,
    },
    dominantColors: ["#F96928", "#090A0C"],
    aiSummary:
      "מדריך היסוד השוויצרי לפרופורציות עמוד מתמטיות, גריד עמודות, היררכיה טיפוגרפית ועיצוב תערוכות · Swiss typographic manual on grid systems.",
    synthetic: true,
    createdAt: BASE_TIME - 6800,
    updatedAt: BASE_TIME - 6800,
  }),
  hydrateStarterItem({
    id: "item-harbor-vault",
    kind: "image",
    title: "קמרון הנמל — קשת בטון חשוף ואוקולוס אור · Port Concrete Vault",
    creatorIds: ["person-perriand"],
    creatorNames: ["שרלוט פריאן · Charlotte Perriand"],
    sourceUrl: "https://www.wikidata.org/wiki/Q256708",
    tags: ["אדריכלות", "ברוטליזם", "קשת", "בטון", "architecture"],
    crateIds: ["crate-spatial"],
    downloadUrl: PLATE_HARBOR_VAULT,
    thumbUrl: PLATE_HARBOR_VAULT,
    fileName: "port-concrete-vault-study.svg",
    width: 1100,
    height: 820,
    dominantColors: ["#6AB19B", "#0F1216", "#FAF675"],
    aiSummary:
      "מחקר קשת מונוליטית בבטון בגוון מרווה ימי עם צל עמוק ופתח שמש צהוב · Board-formed concrete arch study.",
    synthetic: true,
    createdAt: BASE_TIME - 6000,
    updatedAt: BASE_TIME - 6000,
  }),
  hydrateStarterItem({
    id: "item-signal-quadrant",
    kind: "image",
    title: "רביעיית תגי רציף — קונטרה־פורמות גיאומטריות · Signal Quadrant",
    creatorIds: ["person-hara"],
    creatorNames: ["קניה הארה · Kenya Hara"],
    sourceUrl: "https://coolshap.es/",
    tags: ["גיאומטריה", "צלליות", "צבע-שטוח", "shapes", "כרזות"],
    crateIds: ["crate-swiss", "crate-posters"],
    downloadUrl: PLATE_SIGNAL_TICKETS,
    thumbUrl: PLATE_SIGNAL_TICKETS,
    fileName: "signal-quadrant-counterforms.svg",
    width: 960,
    height: 960,
    dominantColors: ["#FF6B3D", "#C6BAFF", "#FAF675", "#1DB936"],
    aiSummary:
      "מחקר ארבעה אריחי איתות בקורל, לבנדר, צהוב וירוק נמל עם צלליות שחורות חדות · Flat geometric counterforms in signal colors.",
    synthetic: true,
    createdAt: BASE_TIME - 5200,
    updatedAt: BASE_TIME - 5200,
  }),
  hydrateStarterItem({
    id: "item-perriand-quote",
    kind: "quote",
    title: "אמנות המגורים · The Art of Dwelling",
    creatorIds: ["person-perriand"],
    creatorNames: ["שרלוט פריאן · Charlotte Perriand"],
    sourceUrl: null,
    tags: ["אדריכלות", "פנים", "מודרניזם", "סביבה"],
    crateIds: ["crate-spatial", "crate-reading"],
    quoteText:
      "הרחבת אמנות המגורים היא אמנות החיים עצמם — חיים בהרמוניה עם הדחפים העמוקים של האדם ועם הסביבה שבנה לעצמו.",
    dominantColors: ["#6AB19B", "#090A0C"],
    aiSummary:
      "הרהור אדריכלי של שרלוט פריאן המחבר בין מלאכת יד אנושית, ארגונומיה מרחבית וחיי היומיום · Charlotte Perriand on dwelling.",
    synthetic: true,
    createdAt: BASE_TIME - 4400,
    updatedAt: BASE_TIME - 4400,
  }),
  hydrateStarterItem({
    id: "item-shapes-gallery-link",
    kind: "link",
    title: "Shapes Gallery — אוצרות אתרים גיאומטריים ומערכות צורה",
    creatorIds: [],
    creatorNames: ["Shapes Gallery"],
    sourceUrl: "https://www.shapes.gallery/",
    tags: ["shapes", "עיצוב-דיגיטלי", "צלליות", "השראה"],
    crateIds: ["crate-swiss"],
    linkMeta: {
      siteName: "shapes.gallery",
      excerpt:
        "אינדקס אוצרות של אתרים גרפיים נועזים, צלליות גיאומטריות, כרטיסים טקטיליים ומערכות גריד מבניות · Curated directory of bold graphic web layouts.",
      previewImage: null,
    },
    dominantColors: ["#DBFA38", "#090A0C"],
    aiSummary:
      "אינדקס השראה לעיצוב דיגיטלי החוגג צלליות גיאומטריות, משטחי צבע שטוחים ומיקרו־אינטראקציות טקטיליות · Geometric web design index.",
    synthetic: true,
    createdAt: BASE_TIME - 3800,
    updatedAt: BASE_TIME - 3800,
  }),
];
