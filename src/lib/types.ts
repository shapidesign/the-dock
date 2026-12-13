export type CargoKind = "image" | "quote" | "book" | "link" | "file";

export type SignalColorKey =
  | "orange"
  | "buoy"
  | "green"
  | "cobalt"
  | "coral"
  | "lavender"
  | "blush"
  | "yellow"
  | "sage"
  | "terracotta"
  | "stone"
  | "sky"
  | "teal"
  | "mint"
  | "plum"
  | "rose"
  | "mustard"
  | "olive"
  | "peach"
  | "charcoal";

export type DockShapeKey =
  | "container"
  | "spark"
  | "shapes"
  | "type"
  | "palette"
  | "camera"
  | "photo"
  | "mic"
  | "books"
  | "quote"
  | "pen"
  | "layout"
  | "arch"
  | "peaks"
  | "cube"
  | "heart"
  | "anchor"
  | "compass"
  // Retired picks still stored on older ships/crew; drawn via an alias
  | "asterisk"
  | "clover"
  | "arrow-ne"
  | "arrow-se"
  | "sunburst"
  | "goblet"
  | "lotus"
  | "prism";

export interface SignalSwatch {
  key: SignalColorKey;
  label: string;
  bg: string;
  ink: string;
  shapeInk: string;
  pillBorder: string;
  mutedInk: string;
}

export const SIGNAL_SWATCHES: Record<SignalColorKey, SignalSwatch> = {
  orange: {
    key: "orange",
    label: "כתום",
    bg: "#F96928",
    ink: "#0B0C0E",
    shapeInk: "#FFF3D6",
    pillBorder: "rgba(11, 12, 14, 0.38)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  buoy: {
    key: "buoy",
    label: "ירוק לימוני",
    bg: "#DBFA38",
    ink: "#0B0C0E",
    shapeInk: "#113B1E",
    pillBorder: "rgba(11, 12, 14, 0.36)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  green: {
    key: "green",
    label: "ירוק",
    bg: "#1DB936",
    ink: "#071309",
    shapeInk: "#DBFA38",
    pillBorder: "rgba(7, 19, 9, 0.38)",
    mutedInk: "rgba(7, 19, 9, 0.75)",
  },
  cobalt: {
    key: "cobalt",
    label: "כחול קובלט",
    bg: "#6878F6",
    ink: "#080A1A",
    shapeInk: "#FAF675",
    pillBorder: "rgba(8, 10, 26, 0.38)",
    mutedInk: "rgba(8, 10, 26, 0.76)",
  },
  coral: {
    key: "coral",
    label: "אלמוג",
    bg: "#FF6B3D",
    ink: "#0B0C0E",
    shapeInk: "#FAF675",
    pillBorder: "rgba(11, 12, 14, 0.36)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  lavender: {
    key: "lavender",
    label: "לבנדר",
    bg: "#C6BAFF",
    ink: "#0B0C0E",
    shapeInk: "#201552",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  blush: {
    key: "blush",
    label: "ורוד בהיר",
    bg: "#F9C6DA",
    ink: "#0B0C0E",
    shapeInk: "#5C1233",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  yellow: {
    key: "yellow",
    label: "צהוב",
    bg: "#FAF675",
    ink: "#0B0C0E",
    shapeInk: "#1B3B22",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  sage: {
    key: "sage",
    label: "מרווה",
    bg: "#6AB19B",
    ink: "#071410",
    shapeInk: "#092B22",
    pillBorder: "rgba(7, 20, 16, 0.36)",
    mutedInk: "rgba(7, 20, 16, 0.74)",
  },
  terracotta: {
    key: "terracotta",
    label: "חלודה",
    bg: "#C2826B",
    ink: "#0B0C0E",
    shapeInk: "#FFF0E6",
    pillBorder: "rgba(11, 12, 14, 0.36)",
    mutedInk: "rgba(11, 12, 14, 0.74)",
  },
  stone: {
    key: "stone",
    label: "אבן",
    bg: "#CFCBC4",
    ink: "#0B0C0E",
    shapeInk: "#242628",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  sky: {
    key: "sky",
    label: "תכלת",
    bg: "#5EC8F2",
    ink: "#06141B",
    shapeInk: "#0B2E4A",
    pillBorder: "rgba(6, 20, 27, 0.36)",
    mutedInk: "rgba(6, 20, 27, 0.74)",
  },
  teal: {
    key: "teal",
    label: "טורקיז",
    bg: "#14B8A6",
    ink: "#041412",
    shapeInk: "#E9FFFB",
    pillBorder: "rgba(4, 20, 18, 0.38)",
    mutedInk: "rgba(4, 20, 18, 0.76)",
  },
  mint: {
    key: "mint",
    label: "ירוק ים",
    bg: "#9BE7C4",
    ink: "#0B0C0E",
    shapeInk: "#0F3B2C",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  plum: {
    key: "plum",
    label: "שזיף",
    bg: "#A35BD6",
    ink: "#0B0C0E",
    shapeInk: "#FCE7FF",
    pillBorder: "rgba(11, 12, 14, 0.38)",
    mutedInk: "rgba(11, 12, 14, 0.76)",
  },
  rose: {
    key: "rose",
    label: "ורוד",
    bg: "#F2557A",
    ink: "#0B0C0E",
    shapeInk: "#FFF0F3",
    pillBorder: "rgba(11, 12, 14, 0.36)",
    mutedInk: "rgba(11, 12, 14, 0.74)",
  },
  mustard: {
    key: "mustard",
    label: "חרדל",
    bg: "#E8B931",
    ink: "#0B0C0E",
    shapeInk: "#3B2A05",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  olive: {
    key: "olive",
    label: "זית",
    bg: "#9AA53A",
    ink: "#0B0C0E",
    shapeInk: "#F5F8D8",
    pillBorder: "rgba(11, 12, 14, 0.36)",
    mutedInk: "rgba(11, 12, 14, 0.74)",
  },
  peach: {
    key: "peach",
    label: "אפרסק",
    bg: "#FFB38A",
    ink: "#0B0C0E",
    shapeInk: "#5A2410",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  charcoal: {
    key: "charcoal",
    label: "אפור צפחה",
    bg: "#242628",
    ink: "#F4F5F7",
    shapeInk: "#DBFA38",
    pillBorder: "rgba(244, 245, 247, 0.32)",
    mutedInk: "rgba(244, 245, 247, 0.72)",
  },
};

export const SIGNAL_COLOR_KEYS = Object.keys(SIGNAL_SWATCHES) as SignalColorKey[];

/**
 * Colors offered for crates. Chartreuse is reserved for the primary action, focus and
 * active state (DESIGN.md's buoy rule), and charcoal disappears on the dark water.
 */
export const CRATE_COLOR_KEYS: SignalColorKey[] = SIGNAL_COLOR_KEYS.filter((k) => k !== "buoy" && k !== "charcoal");

/** The first crate color its siblings don't use yet, so colors keep meaning something. */
export function nextCrateColor(used: Iterable<SignalColorKey>): SignalColorKey {
  const taken = new Set(used);
  return CRATE_COLOR_KEYS.find((k) => !taken.has(k)) ?? CRATE_COLOR_KEYS[taken.size % CRATE_COLOR_KEYS.length];
}

export interface Crate {
  id: string;
  name: string;
  parentId: string | null;
  color: SignalColorKey;
  shape: DockShapeKey;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface BookMeta {
  author?: string | null;
  year?: string | null;
  isbn?: string | null;
  coverUrl?: string | null;
}

export interface LinkMeta {
  siteName?: string | null;
  excerpt?: string | null;
  previewImage?: string | null;
}

export interface CargoLocation {
  label: string;
  country: string | null;
  lat: number | null;
  lng: number | null;
}

export interface PlaceSuggestion {
  id: string;
  label: string;
  country: string | null;
  lat: number | null;
  lng: number | null;
  source: "catalog" | "gazetteer" | "nominatim";
  count?: number;
}

export interface CargoImage {
  id: string;
  storagePath: string | null;
  downloadUrl: string | null;
  thumbUrl: string | null;
  fileName: string | null;
  mimeType: string | null;
  fileSize: number | null;
  width: number | null;
  height: number | null;
}

export interface CargoItem {
  id: string;
  kind: CargoKind;
  title: string;
  creatorIds: string[];
  creatorNames: string[];
  sourceUrl: string | null;
  tags: string[];
  /** Image-derived tags the owner has not accepted yet. */
  suggestedTags?: string[];
  crateIds: string[];
  storagePath?: string | null;
  downloadUrl?: string | null;
  thumbUrl?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileSize?: number | null;
  /** First few KB of text/markdown/code files, for preview and AI context */
  textExcerpt?: string | null;
  width?: number | null;
  height?: number | null;
  dominantColors?: string[];
  /** Additional images bundled into this cargo item after the primary cover image */
  extraImages?: CargoImage[];
  /** Where the work/object was created (origin) */
  originLocation?: CargoLocation | null;
  /** Where the owner discovered or captured it */
  foundLocation?: CargoLocation | null;
  quoteText?: string | null;
  /** Personal free-form description / notes written by the owner */
  notes?: string | null;
  bookMeta?: BookMeta | null;
  linkMeta?: LinkMeta | null;
  aiSummary?: string | null;
  searchTokens?: string[];
  /** Client-readable mirror of the 768d vector for instant cosine fallback while Firestore index builds */
  vectorPreview?: number[];
  synthetic?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Person {
  id: string;
  name: string;
  role: string;
  bio?: string | null;
  avatarUrl?: string | null;
  externalUrl?: string | null;
  wikidataId?: string | null;
  color: SignalColorKey;
  shape: DockShapeKey;
  tags: string[];
  crateIds: string[];
  synthetic?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface CreatorSuggestion {
  id: string;
  name: string;
  role: string;
  description?: string;
  externalUrl?: string;
  avatarUrl?: string;
  wikidataId?: string;
  source: "roster" | "wikidata" | "openlibrary";
  year?: string;
  isbn?: string;
}

export type ExportBinKind = "folder" | "box";

export type ExportStatus = "draft" | "active" | "done";

export type ExportAttachmentKind = "image" | "link" | "video";

/** Topic folder or subtopic box inside מחלקת ייצוא. Two levels: a box parent is a folder. */
export interface ExportBin {
  id: string;
  name: string;
  kind: ExportBinKind;
  parentId: string | null;
  color: SignalColorKey;
  order: number;
  createdAt: number;
  updatedAt: number;
}

export interface ExportTask {
  id: string;
  text: string;
  createdAt: number;
  completedAt: number | null;
}

export interface ExportAttachment {
  id: string;
  kind: ExportAttachmentKind;
  url: string | null;
  storagePath: string | null;
  thumbUrl: string | null;
  title: string | null;
  mimeType: string | null;
  fileName: string | null;
}

export interface ExportIdea {
  id: string;
  title: string;
  body: string;
  tags: string[];
  binId: string | null;
  status: ExportStatus;
  tasks: ExportTask[];
  attachments: ExportAttachment[];
  /** Harbor cargo item ids linked into this idea. */
  cargoIds: string[];
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
}

export interface AdvancedSearchFilters {
  query: string;
  kinds: CargoKind[];
  crateId: string | null;
  includeSubcrates: boolean;
  creatorName: string | null;
  location: string | null;
  tags: string[];
  tagMatchMode: "all" | "any";
  colorFamily: string | null;
  dateRange: "all" | "7d" | "30d" | "90d";
  proximityAnchorId: string | null;
  semanticMode: boolean;
}
