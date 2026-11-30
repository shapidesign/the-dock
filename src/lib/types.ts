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
  | "charcoal";

export type DockShapeKey =
  | "asterisk"
  | "books"
  | "clover"
  | "arrow-ne"
  | "arrow-se"
  | "mic"
  | "camera"
  | "arch"
  | "sunburst"
  | "peaks"
  | "goblet"
  | "lotus"
  | "container"
  | "anchor"
  | "compass"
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
    label: "Signal Orange",
    bg: "#F96928",
    ink: "#0B0C0E",
    shapeInk: "#FFF3D6",
    pillBorder: "rgba(11, 12, 14, 0.38)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  buoy: {
    key: "buoy",
    label: "Chartreuse Buoy",
    bg: "#DBFA38",
    ink: "#0B0C0E",
    shapeInk: "#113B1E",
    pillBorder: "rgba(11, 12, 14, 0.36)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  green: {
    key: "green",
    label: "Harbor Green",
    bg: "#1DB936",
    ink: "#071309",
    shapeInk: "#DBFA38",
    pillBorder: "rgba(7, 19, 9, 0.38)",
    mutedInk: "rgba(7, 19, 9, 0.75)",
  },
  cobalt: {
    key: "cobalt",
    label: "Hull Cobalt",
    bg: "#6878F6",
    ink: "#080A1A",
    shapeInk: "#FAF675",
    pillBorder: "rgba(8, 10, 26, 0.38)",
    mutedInk: "rgba(8, 10, 26, 0.76)",
  },
  coral: {
    key: "coral",
    label: "Port Coral",
    bg: "#FF6B3D",
    ink: "#0B0C0E",
    shapeInk: "#FAF675",
    pillBorder: "rgba(11, 12, 14, 0.36)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  lavender: {
    key: "lavender",
    label: "Deck Lavender",
    bg: "#C6BAFF",
    ink: "#0B0C0E",
    shapeInk: "#201552",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  blush: {
    key: "blush",
    label: "Beacon Blush",
    bg: "#F9C6DA",
    ink: "#0B0C0E",
    shapeInk: "#5C1233",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  yellow: {
    key: "yellow",
    label: "Signal Flare",
    bg: "#FAF675",
    ink: "#0B0C0E",
    shapeInk: "#1B3B22",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  sage: {
    key: "sage",
    label: "Seafoam Sage",
    bg: "#6AB19B",
    ink: "#071410",
    shapeInk: "#092B22",
    pillBorder: "rgba(7, 20, 16, 0.36)",
    mutedInk: "rgba(7, 20, 16, 0.74)",
  },
  terracotta: {
    key: "terracotta",
    label: "Rust Hull",
    bg: "#C2826B",
    ink: "#0B0C0E",
    shapeInk: "#FFF0E6",
    pillBorder: "rgba(11, 12, 14, 0.36)",
    mutedInk: "rgba(11, 12, 14, 0.74)",
  },
  stone: {
    key: "stone",
    label: "Ballast Stone",
    bg: "#CFCBC4",
    ink: "#0B0C0E",
    shapeInk: "#242628",
    pillBorder: "rgba(11, 12, 14, 0.34)",
    mutedInk: "rgba(11, 12, 14, 0.72)",
  },
  charcoal: {
    key: "charcoal",
    label: "Drydock Slate",
    bg: "#242628",
    ink: "#F4F5F7",
    shapeInk: "#DBFA38",
    pillBorder: "rgba(244, 245, 247, 0.32)",
    mutedInk: "rgba(244, 245, 247, 0.72)",
  },
};

export const SIGNAL_COLOR_KEYS = Object.keys(SIGNAL_SWATCHES) as SignalColorKey[];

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

export interface AdvancedSearchFilters {
  query: string;
  kinds: CargoKind[];
  crateId: string | null;
  includeSubcrates: boolean;
  creatorName: string | null;
  tags: string[];
  tagMatchMode: "all" | "any";
  colorFamily: string | null;
  dateRange: "all" | "7d" | "30d" | "90d";
  proximityAnchorId: string | null;
  semanticMode: boolean;
}
