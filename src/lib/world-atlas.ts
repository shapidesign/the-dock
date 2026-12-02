import type { CargoItem, CargoLocation, PlaceSuggestion } from "./types.ts";

export const MAP_W = 1000;
export const MAP_H = 460;
export const LAT_MAX = 82;
export const LAT_MIN = -60;
export const MIN_MAP_ZOOM = 1;
export const MAX_MAP_ZOOM = 320;
/** ~2.7 km tolerance so bilingual names for the same city merge without swallowing nearby towns/districts. */
export const SAME_PORT_DEG = 0.025;

export interface MapViewport {
  zoom: number;
  cx: number;
  cy: number;
}

export interface ClampedMapViewport extends MapViewport {
  vx: number;
  vy: number;
  vw: number;
  vh: number;
}

export const DEFAULT_MAP_VIEWPORT: MapViewport = {
  zoom: 1,
  cx: MAP_W / 2,
  cy: MAP_H / 2,
};

/** Equirectangular projection from WGS84 (lat, lng) into nocturnal chart coordinates (1000×460). */
export function projectPoint(lat: number, lng: number): { x: number; y: number } {
  const clampedLat = Math.max(LAT_MIN, Math.min(LAT_MAX, lat));
  const wrappedLng = ((((lng + 180) % 360) + 360) % 360) - 180;
  const x = ((wrappedLng + 180) / 360) * MAP_W;
  const y = ((LAT_MAX - clampedLat) / (LAT_MAX - LAT_MIN)) * MAP_H;
  return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
}

/** Inverse equirectangular projection from chart coordinates (1000×460) back to WGS84 (lat, lng). */
export function unprojectPoint(x: number, y: number): { lat: number; lng: number } {
  const lng = (Math.max(0, Math.min(MAP_W, x)) / MAP_W) * 360 - 180;
  const lat = LAT_MAX - (Math.max(0, Math.min(MAP_H, y)) / MAP_H) * (LAT_MAX - LAT_MIN);
  return { lat: Number(lat.toFixed(4)), lng: Number(lng.toFixed(4)) };
}

/** Clamps zoom and center so the SVG viewBox never leaves the 1000×460 chart bounds. */
export function clampMapViewport(vp: MapViewport): ClampedMapViewport {
  const rawZoom = Number.isFinite(vp.zoom) ? vp.zoom : 1;
  const zoom = Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, rawZoom));
  const vw = MAP_W / zoom;
  const vh = MAP_H / zoom;
  const rawCx = Number.isFinite(vp.cx) ? vp.cx : MAP_W / 2;
  const rawCy = Number.isFinite(vp.cy) ? vp.cy : MAP_H / 2;
  const cx = Math.max(vw / 2, Math.min(MAP_W - vw / 2, rawCx));
  const cy = Math.max(vh / 2, Math.min(MAP_H - vh / 2, rawCy));
  return {
    zoom,
    cx,
    cy,
    vx: cx - vw / 2,
    vy: cy - vh / 2,
    vw,
    vh,
  };
}

/** Zooms around a normalized viewport anchor (`normX, normY` in `[0, 1]`) so the point under the cursor stays fixed. */
export function zoomMapAroundPoint(
  vp: MapViewport,
  nextZoom: number,
  normX = 0.5,
  normY = 0.5
): ClampedMapViewport {
  const cur = clampMapViewport(vp);
  const fx = Math.max(0, Math.min(1, normX));
  const fy = Math.max(0, Math.min(1, normY));
  const wx = cur.vx + fx * cur.vw;
  const wy = cur.vy + fy * cur.vh;
  const z = Math.max(MIN_MAP_ZOOM, Math.min(MAX_MAP_ZOOM, Number.isFinite(nextZoom) ? nextZoom : cur.zoom));
  const nvw = MAP_W / z;
  const nvh = MAP_H / z;
  const nvx = wx - fx * nvw;
  const nvy = wy - fy * nvh;
  return clampMapViewport({ zoom: z, cx: nvx + nvw / 2, cy: nvy + nvh / 2 });
}

/** Pans the viewport by normalized pointer movement fractions (`deltaNormX, deltaNormY`). */
export function panMapByFraction(
  vp: MapViewport,
  deltaNormX: number,
  deltaNormY: number
): ClampedMapViewport {
  const cur = clampMapViewport(vp);
  return clampMapViewport({
    zoom: cur.zoom,
    cx: cur.cx - deltaNormX * cur.vw,
    cy: cur.cy - deltaNormY * cur.vh,
  });
}

/** Returns true if chart point `(x, y)` lies inside the current viewport (with optional screen-pixel margin). */
export function isPointInViewport(x: number, y: number, vp: MapViewport, padScreenPx = 0): boolean {
  const cur = clampMapViewport(vp);
  const pad = padScreenPx / cur.zoom;
  return (
    x >= cur.vx - pad &&
    x <= cur.vx + cur.vw + pad &&
    y >= cur.vy - pad &&
    y <= cur.vy + cur.vh + pad
  );
}

export interface MapRegionPreset {
  id: string;
  label: string;
  viewport: MapViewport;
}

export const MAP_REGION_PRESETS: ReadonlyArray<MapRegionPreset> = [
  { id: "world", label: "כל העולם", viewport: DEFAULT_MAP_VIEWPORT },
  { id: "israel", label: "ישראל והאזור", viewport: { ...projectPoint(31.85, 34.9), zoom: 28 } },
  { id: "europe", label: "אירופה", viewport: { ...projectPoint(48.2, 10.5), zoom: 5.2 } },
  { id: "east-asia", label: "מזרח אסיה", viewport: { ...projectPoint(35.0, 134), zoom: 6.5 } },
  { id: "americas", label: "אמריקה", viewport: { ...projectPoint(36, -86), zoom: 3.4 } },
].map((r) => ({
  id: r.id,
  label: r.label,
  viewport: "x" in r.viewport ? { zoom: r.viewport.zoom, cx: r.viewport.x, cy: r.viewport.y } : r.viewport,
}));

/** Formats decimal degrees into maritime degrees-minutes telemetry (e.g. `32°05'N 34°47'E`). */
export function formatCoordsDMS(lat?: number | null, lng?: number | null): string | null {
  if (typeof lat !== "number" || typeof lng !== "number" || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  const fmt = (val: number, pos: string, neg: string) => {
    const abs = Math.abs(val);
    const deg = Math.floor(abs);
    const min = Math.min(59, Math.round((abs - deg) * 60));
    return `${String(deg).padStart(2, "0")}°${String(min).padStart(2, "0")}'${val >= 0 ? pos : neg}`;
  };
  return `${fmt(lat, "N", "S")} ${fmt(lng, "E", "W")}`;
}

export function normalizeLocationKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[·•|]/g, ",");
}

interface GazetteerEntry {
  he: string;
  en: string;
  countryHe: string;
  countryEn: string;
  lat: number;
  lng: number;
  aliases?: string[];
}

/**
 * Built-in zero-latency gazetteer of major design, art, architecture & world ports (HE + EN).
 * Powers instant offline autocomplete and automatic coordinate enrichment on manual Enter.
 */
const GAZETTEER: ReadonlyArray<GazetteerEntry> = [
  // Israel
  { he: "תל אביב", en: "Tel Aviv", countryHe: "ישראל", countryEn: "Israel", lat: 32.0853, lng: 34.7818, aliases: ["tlv", "תל אביב-יפו"] },
  { he: "יפו", en: "Jaffa", countryHe: "ישראל", countryEn: "Israel", lat: 32.0525, lng: 34.7516, aliases: ["שוק הפשפשים"] },
  { he: "ירושלים", en: "Jerusalem", countryHe: "ישראל", countryEn: "Israel", lat: 31.7683, lng: 35.2137 },
  { he: "חיפה", en: "Haifa", countryHe: "ישראל", countryEn: "Israel", lat: 32.794, lng: 34.9896 },
  { he: "חולון", en: "Holon", countryHe: "ישראל", countryEn: "Israel", lat: 32.0158, lng: 34.7874 },
  { he: "הרצליה", en: "Herzliya", countryHe: "ישראל", countryEn: "Israel", lat: 32.1663, lng: 34.8433 },
  { he: "רמת גן", en: "Ramat Gan", countryHe: "ישראל", countryEn: "Israel", lat: 32.0684, lng: 34.8248 },
  { he: "באר שבע", en: "Be'er Sheva", countryHe: "ישראל", countryEn: "Israel", lat: 31.253, lng: 34.7915 },
  { he: "מצפה רמון", en: "Mitzpe Ramon", countryHe: "ישראל", countryEn: "Israel", lat: 30.6103, lng: 34.8019 },
  { he: "ישראל", en: "Israel", countryHe: "ישראל", countryEn: "Israel", lat: 31.5, lng: 34.85 },

  // Europe
  { he: "ציריך", en: "Zurich", countryHe: "שווייץ", countryEn: "Switzerland", lat: 47.3769, lng: 8.5417, aliases: ["zürich"] },
  { he: "באזל", en: "Basel", countryHe: "שווייץ", countryEn: "Switzerland", lat: 47.5596, lng: 7.5886 },
  { he: "ז׳נבה", en: "Geneva", countryHe: "שווייץ", countryEn: "Switzerland", lat: 46.2044, lng: 6.1432 },
  { he: "שווייץ", en: "Switzerland", countryHe: "שווייץ", countryEn: "Switzerland", lat: 46.8182, lng: 8.2275 },
  { he: "ברלין", en: "Berlin", countryHe: "גרמניה", countryEn: "Germany", lat: 52.52, lng: 13.405 },
  { he: "מינכן", en: "Munich", countryHe: "גרמניה", countryEn: "Germany", lat: 48.1351, lng: 11.582 },
  { he: "אולם", en: "Ulm", countryHe: "גרמניה", countryEn: "Germany", lat: 48.4011, lng: 9.9876 },
  { he: "דסאו", en: "Dessau", countryHe: "גרמניה", countryEn: "Germany", lat: 51.8386, lng: 12.2455, aliases: ["bauhaus", "באוהאוס"] },
  { he: "פרנקפורט", en: "Frankfurt", countryHe: "גרמניה", countryEn: "Germany", lat: 50.1109, lng: 8.6821 },
  { he: "המבורג", en: "Hamburg", countryHe: "גרמניה", countryEn: "Germany", lat: 53.5511, lng: 9.9937 },
  { he: "גרמניה", en: "Germany", countryHe: "גרמניה", countryEn: "Germany", lat: 51.1657, lng: 10.4515 },
  { he: "פריז", en: "Paris", countryHe: "צרפת", countryEn: "France", lat: 48.8566, lng: 2.3522 },
  { he: "מרסיי", en: "Marseille", countryHe: "צרפת", countryEn: "France", lat: 43.2965, lng: 5.3698 },
  { he: "צרפת", en: "France", countryHe: "צרפת", countryEn: "France", lat: 46.2276, lng: 2.2137 },
  { he: "לונדון", en: "London", countryHe: "בריטניה", countryEn: "United Kingdom", lat: 51.5074, lng: -0.1278 },
  { he: "גלאזגו", en: "Glasgow", countryHe: "בריטניה", countryEn: "United Kingdom", lat: 55.8642, lng: -4.2518 },
  { he: "בריטניה", en: "United Kingdom", countryHe: "בריטניה", countryEn: "United Kingdom", lat: 54.0, lng: -2.0, aliases: ["uk", "england", "אנגליה"] },
  { he: "מילאנו", en: "Milan", countryHe: "איטליה", countryEn: "Italy", lat: 45.4642, lng: 9.19 },
  { he: "ונציה", en: "Venice", countryHe: "איטליה", countryEn: "Italy", lat: 45.4408, lng: 12.3155 },
  { he: "רומא", en: "Rome", countryHe: "איטליה", countryEn: "Italy", lat: 41.9028, lng: 12.4964 },
  { he: "פירנצה", en: "Florence", countryHe: "איטליה", countryEn: "Italy", lat: 43.7696, lng: 11.2558 },
  { he: "טורינו", en: "Turin", countryHe: "איטליה", countryEn: "Italy", lat: 45.0703, lng: 7.6869 },
  { he: "איטליה", en: "Italy", countryHe: "איטליה", countryEn: "Italy", lat: 42.8333, lng: 12.8333 },
  { he: "אמסטרדם", en: "Amsterdam", countryHe: "הולנד", countryEn: "Netherlands", lat: 52.3676, lng: 4.9041 },
  { he: "רוטרדם", en: "Rotterdam", countryHe: "הולנד", countryEn: "Netherlands", lat: 51.9244, lng: 4.4777 },
  { he: "איינדהובן", en: "Eindhoven", countryHe: "הולנד", countryEn: "Netherlands", lat: 51.4416, lng: 5.4697 },
  { he: "הולנד", en: "Netherlands", countryHe: "הולנד", countryEn: "Netherlands", lat: 52.1326, lng: 5.2913 },
  { he: "אנטוורפן", en: "Antwerp", countryHe: "בלגיה", countryEn: "Belgium", lat: 51.2194, lng: 4.4025 },
  { he: "בריסל", en: "Brussels", countryHe: "בלגיה", countryEn: "Belgium", lat: 50.8503, lng: 4.3517 },
  { he: "קופנהגן", en: "Copenhagen", countryHe: "דנמרק", countryEn: "Denmark", lat: 55.6761, lng: 12.5683 },
  { he: "דנמרק", en: "Denmark", countryHe: "דנמרק", countryEn: "Denmark", lat: 56.2639, lng: 9.5018 },
  { he: "סטוקהולם", en: "Stockholm", countryHe: "שוודיה", countryEn: "Sweden", lat: 59.3293, lng: 18.0686 },
  { he: "שוודיה", en: "Sweden", countryHe: "שוודיה", countryEn: "Sweden", lat: 60.1282, lng: 18.6435 },
  { he: "הלסינקי", en: "Helsinki", countryHe: "פינלנד", countryEn: "Finland", lat: 60.1699, lng: 24.9384 },
  { he: "פינלנד", en: "Finland", countryHe: "פינלנד", countryEn: "Finland", lat: 61.9241, lng: 25.7482 },
  { he: "אוסלו", en: "Oslo", countryHe: "נורווגיה", countryEn: "Norway", lat: 59.9139, lng: 10.7522 },
  { he: "רייקיאוויק", en: "Reykjavik", countryHe: "איסלנד", countryEn: "Iceland", lat: 64.1466, lng: -21.9426 },
  { he: "ברצלונה", en: "Barcelona", countryHe: "ספרד", countryEn: "Spain", lat: 41.3874, lng: 2.1686 },
  { he: "מדריד", en: "Madrid", countryHe: "ספרד", countryEn: "Spain", lat: 40.4168, lng: -3.7038 },
  { he: "בילבאו", en: "Bilbao", countryHe: "ספרד", countryEn: "Spain", lat: 43.263, lng: -2.935 },
  { he: "ספרד", en: "Spain", countryHe: "ספרד", countryEn: "Spain", lat: 40.4637, lng: -3.7492 },
  { he: "ליסבון", en: "Lisbon", countryHe: "פורטוגל", countryEn: "Portugal", lat: 38.7223, lng: -9.1393 },
  { he: "פורטו", en: "Porto", countryHe: "פורטוגל", countryEn: "Portugal", lat: 41.1579, lng: -8.6291 },
  { he: "וינה", en: "Vienna", countryHe: "אוסטריה", countryEn: "Austria", lat: 48.2082, lng: 16.3738 },
  { he: "פראג", en: "Prague", countryHe: "צ׳כיה", countryEn: "Czechia", lat: 50.0755, lng: 14.4378 },
  { he: "ורשה", en: "Warsaw", countryHe: "פולין", countryEn: "Poland", lat: 52.2297, lng: 21.0122 },
  { he: "בודפשט", en: "Budapest", countryHe: "הונגריה", countryEn: "Hungary", lat: 47.4979, lng: 19.0402 },
  { he: "אתונה", en: "Athens", countryHe: "יוון", countryEn: "Greece", lat: 37.9838, lng: 23.7275 },
  { he: "יוון", en: "Greece", countryHe: "יוון", countryEn: "Greece", lat: 39.0742, lng: 21.8243 },
  { he: "איסטנבול", en: "Istanbul", countryHe: "טורקיה", countryEn: "Turkey", lat: 41.0082, lng: 28.9784 },

  // Asia
  { he: "טוקיו", en: "Tokyo", countryHe: "יפן", countryEn: "Japan", lat: 35.6762, lng: 139.6503 },
  { he: "קיוטו", en: "Kyoto", countryHe: "יפן", countryEn: "Japan", lat: 35.0116, lng: 135.7681 },
  { he: "אוסקה", en: "Osaka", countryHe: "יפן", countryEn: "Japan", lat: 34.6937, lng: 135.5023 },
  { he: "נאושימה", en: "Naoshima", countryHe: "יפן", countryEn: "Japan", lat: 34.4603, lng: 133.9956 },
  { he: "יפן", en: "Japan", countryHe: "יפן", countryEn: "Japan", lat: 36.2048, lng: 138.2529 },
  { he: "סיאול", en: "Seoul", countryHe: "דרום קוריאה", countryEn: "South Korea", lat: 37.5665, lng: 126.978, aliases: ["קוריאה", "korea"] },
  { he: "טאיפיי", en: "Taipei", countryHe: "טאיוואן", countryEn: "Taiwan", lat: 25.033, lng: 121.5654 },
  { he: "הונג קונג", en: "Hong Kong", countryHe: "הונג קונג", countryEn: "Hong Kong", lat: 22.3193, lng: 114.1694 },
  { he: "שנחאי", en: "Shanghai", countryHe: "סין", countryEn: "China", lat: 31.2304, lng: 121.4737 },
  { he: "בייג׳ינג", en: "Beijing", countryHe: "סין", countryEn: "China", lat: 39.9042, lng: 116.4074 },
  { he: "סין", en: "China", countryHe: "סין", countryEn: "China", lat: 35.8617, lng: 104.1954 },
  { he: "סינגפור", en: "Singapore", countryHe: "סינגפור", countryEn: "Singapore", lat: 1.3521, lng: 103.8198 },
  { he: "בנגקוק", en: "Bangkok", countryHe: "תאילנד", countryEn: "Thailand", lat: 13.7563, lng: 100.5018 },
  { he: "מומבאי", en: "Mumbai", countryHe: "הודו", countryEn: "India", lat: 19.076, lng: 72.8777 },
  { he: "אחמדאבאד", en: "Ahmedabad", countryHe: "הודו", countryEn: "India", lat: 23.0225, lng: 72.5714 },
  { he: "צ׳נדיגאר", en: "Chandigarh", countryHe: "הודו", countryEn: "India", lat: 30.7333, lng: 76.7794 },
  { he: "הודו", en: "India", countryHe: "הודו", countryEn: "India", lat: 21.0, lng: 78.0 },

  // Americas
  { he: "ניו יורק", en: "New York", countryHe: "ארה״ב", countryEn: "United States", lat: 40.7128, lng: -74.006, aliases: ["nyc"] },
  { he: "ברוקלין", en: "Brooklyn", countryHe: "ארה״ב", countryEn: "United States", lat: 40.6782, lng: -73.9442 },
  { he: "מנהטן", en: "Manhattan", countryHe: "ארה״ב", countryEn: "United States", lat: 40.7831, lng: -73.9712 },
  { he: "לוס אנג׳לס", en: "Los Angeles", countryHe: "ארה״ב", countryEn: "United States", lat: 34.0522, lng: -118.2437, aliases: ["la"] },
  { he: "סן פרנסיסקו", en: "San Francisco", countryHe: "ארה״ב", countryEn: "United States", lat: 37.7749, lng: -122.4194, aliases: ["sf"] },
  { he: "שיקגו", en: "Chicago", countryHe: "ארה״ב", countryEn: "United States", lat: 41.8781, lng: -87.6298 },
  { he: "בוסטון", en: "Boston", countryHe: "ארה״ב", countryEn: "United States", lat: 42.3601, lng: -71.0589 },
  { he: "מיאמי", en: "Miami", countryHe: "ארה״ב", countryEn: "United States", lat: 25.7617, lng: -80.1918 },
  { he: "ארה״ב", en: "United States", countryHe: "ארה״ב", countryEn: "United States", lat: 39.8283, lng: -98.5795, aliases: ["usa", "ארצות הברית"] },
  { he: "מונטריאול", en: "Montreal", countryHe: "קנדה", countryEn: "Canada", lat: 45.5017, lng: -73.5673 },
  { he: "טורונטו", en: "Toronto", countryHe: "קנדה", countryEn: "Canada", lat: 43.6532, lng: -79.3832 },
  { he: "ונקובר", en: "Vancouver", countryHe: "קנדה", countryEn: "Canada", lat: 49.2827, lng: -123.1207 },
  { he: "מקסיקו סיטי", en: "Mexico City", countryHe: "מקסיקו", countryEn: "Mexico", lat: 19.4326, lng: -99.1332, aliases: ["cdmx", "מקסיקו"] },
  { he: "סאו פאולו", en: "São Paulo", countryHe: "ברזיל", countryEn: "Brazil", lat: -23.5505, lng: -46.6333, aliases: ["sao paulo"] },
  { he: "ריו דה ז׳ניירו", en: "Rio de Janeiro", countryHe: "ברזיל", countryEn: "Brazil", lat: -22.9068, lng: -43.1729 },
  { he: "ברזיליה", en: "Brasília", countryHe: "ברזיל", countryEn: "Brazil", lat: -15.7975, lng: -47.8919, aliases: ["brasilia"] },
  { he: "ברזיל", en: "Brazil", countryHe: "ברזיל", countryEn: "Brazil", lat: -14.235, lng: -51.9253 },
  { he: "בואנוס איירס", en: "Buenos Aires", countryHe: "ארגנטינה", countryEn: "Argentina", lat: -34.6037, lng: -58.3816 },
  { he: "בוגוטה", en: "Bogotá", countryHe: "קולומביה", countryEn: "Colombia", lat: 4.711, lng: -74.0721 },

  // Africa & Oceania
  { he: "מרקש", en: "Marrakesh", countryHe: "מרוקו", countryEn: "Morocco", lat: 31.6295, lng: -7.9811, aliases: ["מרוקו", "morocco"] },
  { he: "קהיר", en: "Cairo", countryHe: "מצרים", countryEn: "Egypt", lat: 30.0444, lng: 31.2357 },
  { he: "קייפטאון", en: "Cape Town", countryHe: "דרום אפריקה", countryEn: "South Africa", lat: -33.9249, lng: 18.4241 },
  { he: "סידני", en: "Sydney", countryHe: "אוסטרליה", countryEn: "Australia", lat: -33.8688, lng: 151.2093 },
  { he: "מלבורן", en: "Melbourne", countryHe: "אוסטרליה", countryEn: "Australia", lat: -37.8136, lng: 144.9631 },
  { he: "אוסטרליה", en: "Australia", countryHe: "אוסטרליה", countryEn: "Australia", lat: -25.2744, lng: 133.7751 },
  { he: "אוקלנד", en: "Auckland", countryHe: "ניו זילנד", countryEn: "New Zealand", lat: -36.8485, lng: 174.7633 },
];

function formatEntryLabel(entry: GazetteerEntry): string {
  return entry.he === entry.countryHe ? entry.he : `${entry.he}, ${entry.countryHe}`;
}

export function searchGazetteer(query: string, limit = 6): PlaceSuggestion[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const scored: Array<{ entry: GazetteerEntry; score: number }> = [];
  for (const entry of GAZETTEER) {
    const terms = [
      entry.he.toLowerCase(),
      entry.en.toLowerCase(),
      entry.countryHe.toLowerCase(),
      entry.countryEn.toLowerCase(),
      formatEntryLabel(entry).toLowerCase(),
      `${entry.en.toLowerCase()}, ${entry.countryEn.toLowerCase()}`,
      ...(entry.aliases ?? []).map((a) => a.toLowerCase()),
    ];
    let best = 0;
    for (const t of terms) {
      if (t === q) best = Math.max(best, 100);
      else if (t.startsWith(q)) best = Math.max(best, 70);
      else if (t.includes(q)) best = Math.max(best, 35);
    }
    if (best > 0) scored.push({ entry, score: best });
  }
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ entry }) => ({
      id: `gaz-${entry.en.toLowerCase().replace(/\s+/g, "-")}`,
      label: formatEntryLabel(entry),
      country: entry.countryHe,
      lat: entry.lat,
      lng: entry.lng,
      source: "gazetteer",
    }));
}

/** Resolves exact manual input (e.g. `"טוקיו"` or `"Zurich"`) into coordinates when known. */
export function resolveKnownLocation(
  raw: string,
  catalogItems: ReadonlyArray<Pick<CargoItem, "originLocation" | "foundLocation">> = []
): CargoLocation | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const key = normalizeLocationKey(trimmed);

  // 1. Reuse existing catalog location if already geocoded
  for (const it of catalogItems) {
    for (const loc of [it.originLocation, it.foundLocation]) {
      if (!loc) continue;
      if (normalizeLocationKey(loc.label) === key && loc.lat !== null && loc.lng !== null) {
        return {
          label: loc.label,
          country: loc.country ?? null,
          lat: loc.lat,
          lng: loc.lng,
        };
      }
    }
  }

  // 2. Exact match against built-in gazetteer (city, "city, country", or alias)
  for (const entry of GAZETTEER) {
    const exactTerms = [
      entry.he.toLowerCase(),
      entry.en.toLowerCase(),
      formatEntryLabel(entry).toLowerCase(),
      `${entry.en.toLowerCase()}, ${entry.countryEn.toLowerCase()}`,
      ...(entry.aliases ?? []).map((a) => a.toLowerCase()),
    ];
    if (exactTerms.includes(key)) {
      return {
        label: formatEntryLabel(entry),
        country: entry.countryHe,
        lat: entry.lat,
        lng: entry.lng,
      };
    }
  }

  return {
    label: trimmed.slice(0, 160),
    country: null,
    lat: null,
    lng: null,
  };
}

/** Ranks previously used locations across the harbor for 1-tap chips & instant autocomplete. */
export function rankCatalogLocations(
  items: ReadonlyArray<Pick<CargoItem, "originLocation" | "foundLocation">>,
  query = "",
  limit = 6
): PlaceSuggestion[] {
  const q = query.trim().toLowerCase();
  const map = new Map<string, { loc: CargoLocation; count: number }>();

  for (const item of items) {
    for (const loc of [item.originLocation, item.foundLocation]) {
      if (!loc?.label) continue;
      const key = normalizeLocationKey(loc.label);
      const prev = map.get(key);
      if (prev) {
        prev.count += 1;
        if ((prev.loc.lat === null || prev.loc.lng === null) && loc.lat !== null && loc.lng !== null) {
          prev.loc = loc;
        }
      } else {
        map.set(key, { loc, count: 1 });
      }
    }
  }

  return [...map.entries()]
    .filter(([, { loc }]) => !q || loc.label.toLowerCase().includes(q) || (loc.country ?? "").toLowerCase().includes(q))
    .sort((a, b) => b[1].count - a[1].count || a[1].loc.label.localeCompare(b[1].loc.label))
    .slice(0, limit)
    .map(([key, { loc, count }]) => ({
      id: `cat-${key}`,
      label: loc.label,
      country: loc.country ?? null,
      lat: loc.lat ?? null,
      lng: loc.lng ?? null,
      source: "catalog",
      count,
    }));
}

export type AtlasLens = "all" | "origin" | "found";

export interface WorldPort {
  key: string;
  label: string;
  country: string | null;
  lat: number | null;
  lng: number | null;
  originItemIds: string[];
  foundItemIds: string[];
  allItemIds: string[];
}

export interface ShippingRoute {
  key: string;
  fromPortKey: string;
  toPortKey: string;
  fromLabel: string;
  toLabel: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  pathD: string;
  itemIds: string[];
}

function nearSameCoords(a: CargoLocation, b: { lat: number | null; lng: number | null }): boolean {
  if (a.lat === null || a.lng === null || b.lat === null || b.lng === null) return false;
  return Math.abs(a.lat - b.lat) <= SAME_PORT_DEG && Math.abs(a.lng - b.lng) <= SAME_PORT_DEG;
}

/** Clusters all item origin & discovery locations into unified world ports. */
export function aggregateWorldPorts(items: ReadonlyArray<CargoItem>): WorldPort[] {
  const ports: WorldPort[] = [];

  const upsertPort = (rawLoc: CargoLocation): WorldPort => {
    const enriched =
      rawLoc.lat !== null && rawLoc.lng !== null
        ? rawLoc
        : resolveKnownLocation(rawLoc.label) ?? rawLoc;
    const normKey = normalizeLocationKey(enriched.label);

    let match = ports.find(
      (p) => p.key === normKey || nearSameCoords(enriched, p)
    );
    if (!match) {
      match = {
        key: normKey,
        label: enriched.label,
        country: enriched.country ?? null,
        lat: enriched.lat ?? null,
        lng: enriched.lng ?? null,
        originItemIds: [],
        foundItemIds: [],
        allItemIds: [],
      };
      ports.push(match);
    } else {
      if (match.lat === null && enriched.lat !== null && enriched.lng !== null) {
        match.lat = enriched.lat;
        match.lng = enriched.lng;
      }
      if (!match.country && enriched.country) {
        match.country = enriched.country;
      }
      // Prefer Hebrew label if one exists
      if (!/[\u0590-\u05FF]/.test(match.label) && /[\u0590-\u05FF]/.test(enriched.label)) {
        match.label = enriched.label;
      }
    }
    return match;
  };

  for (const item of items) {
    if (item.originLocation?.label) {
      const p = upsertPort(item.originLocation);
      if (!p.originItemIds.includes(item.id)) p.originItemIds.push(item.id);
      if (!p.allItemIds.includes(item.id)) p.allItemIds.push(item.id);
    }
    if (item.foundLocation?.label) {
      const p = upsertPort(item.foundLocation);
      if (!p.foundItemIds.includes(item.id)) p.foundItemIds.push(item.id);
      if (!p.allItemIds.includes(item.id)) p.allItemIds.push(item.id);
    }
  }

  return ports.sort(
    (a, b) => b.allItemIds.length - a.allItemIds.length || a.label.localeCompare(b.label)
  );
}

/** Builds curved great-circle-style shipping arcs for items created in one port and found in another. */
export function buildShippingRoutes(
  items: ReadonlyArray<CargoItem>,
  ports: ReadonlyArray<WorldPort>
): ShippingRoute[] {
  const portForItem = (itemId: string, kind: "origin" | "found") =>
    ports.find((p) => (kind === "origin" ? p.originItemIds.includes(itemId) : p.foundItemIds.includes(itemId)));

  const byPair = new Map<string, ShippingRoute>();
  for (const item of items) {
    if (!item.originLocation?.label || !item.foundLocation?.label) continue;
    const orig = portForItem(item.id, "origin");
    const found = portForItem(item.id, "found");
    if (!orig || !found || orig.key === found.key) continue;
    if (orig.lat === null || orig.lng === null || found.lat === null || found.lng === null) continue;

    const pairKey = `${orig.key}->${found.key}`;
    const existing = byPair.get(pairKey);
    if (existing) {
      existing.itemIds.push(item.id);
      continue;
    }

    const from = projectPoint(orig.lat, orig.lng);
    const to = projectPoint(found.lat, found.lng);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    const lift = Math.min(95, Math.max(18, dist * 0.24));
    const cx = Number(((from.x + to.x) / 2).toFixed(1));
    const cy = Number(Math.max(12, (from.y + to.y) * 0.5 - lift).toFixed(1));
    const pathD = `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;

    byPair.set(pairKey, {
      key: pairKey,
      fromPortKey: orig.key,
      toPortKey: found.key,
      fromLabel: orig.label,
      toLabel: found.label,
      from,
      to,
      pathD,
      itemIds: [item.id],
    });
  }

  return [...byPair.values()];
}

/**
 * Simplified WGS84 `[lng, lat]` landmass rings projected through `projectPoint(lat, lng)`
 * so coastlines and city pins share identical mathematical projection.
 */
const LANDMASS_RINGS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  // North & Central America
  [
    [-168, 66], [-162, 70], [-141, 70], [-128, 71], [-114, 69], [-95, 72], [-82, 70],
    [-78, 63], [-90, 57], [-80, 52], [-64, 60], [-56, 52], [-66, 45], [-70, 42],
    [-75, 39], [-76, 35], [-81, 31], [-80, 25], [-83, 28], [-90, 29], [-97, 26],
    [-96, 19], [-90, 21], [-87, 21], [-88, 16], [-83, 14], [-84, 10], [-79, 9],
    [-78, 8], [-82, 8], [-86, 11], [-92, 14], [-97, 16], [-105, 20], [-109, 24],
    [-112, 31], [-115, 28], [-110, 23], [-114, 27], [-117, 32], [-122, 37],
    [-124, 42], [-124, 48], [-130, 54], [-137, 58], [-148, 61], [-152, 58],
    [-162, 55], [-166, 60], [-168, 66],
  ],
  // Baffin & Canadian Arctic
  [
    [-85, 74], [-68, 72], [-62, 66], [-72, 64], [-80, 68], [-85, 74],
  ],
  // Greenland
  [
    [-52, 60], [-43, 60], [-36, 66], [-22, 71], [-18, 77], [-28, 81], [-54, 81],
    [-68, 77], [-58, 74], [-53, 68], [-52, 60],
  ],
  // Cuba & Hispaniola
  [
    [-85, 22], [-79, 23], [-74, 20], [-78, 20], [-84, 21], [-85, 22],
  ],
  [
    [-74, 20], [-68, 19], [-71, 18], [-74, 19], [-74, 20],
  ],
  // South America
  [
    [-78, 9], [-75, 11], [-71, 12], [-62, 11], [-52, 5], [-49, 0], [-42, -3],
    [-35, -6], [-35, -10], [-39, -15], [-40, -21], [-43, -23], [-48, -26],
    [-50, -30], [-54, -34], [-58, -38], [-63, -41], [-66, -45], [-68, -52],
    [-66, -55], [-71, -54], [-75, -48], [-73, -40], [-72, -33], [-71, -24],
    [-71, -18], [-76, -14], [-81, -5], [-80, 1], [-78, 9],
  ],
  // Iceland
  [
    [-24, 65], [-18, 66.5], [-14, 65], [-19, 63.5], [-24, 65],
  ],
  // Great Britain & Ireland
  [
    [-6, 58.5], [-2, 58], [-1, 54], [1.5, 52.5], [1, 51], [-5, 50], [-5, 52],
    [-3, 53.5], [-5, 55], [-6, 58.5],
  ],
  [
    [-10, 54.5], [-6, 55], [-6, 52], [-10, 51.5], [-10, 54.5],
  ],
  // Continental Europe + Scandinavia + Iberia + Italy + Greece
  [
    [-9, 43], [-9.5, 38.7], [-8.8, 37], [-5.5, 36], [-1, 37.5], [0.5, 40.5],
    [3, 42.5], [5, 43.3], [7.5, 43.8], [9.2, 44.3], [10.5, 43], [12.5, 41.5],
    [15.8, 38.2], [18.4, 40.2], [16, 42], [13.8, 44.5], [12.3, 45.4], [13.8, 45.6],
    [15, 44], [19, 41.5], [20.5, 39], [22.5, 36.8], [24, 38], [23, 40.5],
    [26, 41], [29, 41.2], [28.5, 44], [30.5, 46.5], [36, 45.5], [39, 47],
    [45, 44], [50, 46], [56, 52], [60, 60], [66, 68], [52, 69], [42, 67],
    [34, 69], [28, 71], [20, 70], [14, 67], [8, 63], [5, 60], [7, 58],
    [11, 59], [12.5, 56], [14, 55.5], [17, 59], [19, 63], [24, 65.5], [25, 60],
    [28, 60], [24, 59], [21, 56], [19, 54.5], [14, 54], [10.5, 54.5], [9.5, 57],
    [8.2, 55.5], [8.5, 53.8], [5, 53], [3.5, 51.2], [1.5, 50.8], [-1.8, 48.6],
    [-4.6, 48.3], [-1.5, 46], [-1.8, 43.4], [-9, 43],
  ],
  // Corsica, Sardinia, Sicily, Crete, Cyprus
  [
    [8.6, 42.9], [9.5, 42.8], [9.3, 41.4], [8.6, 41.6], [8.6, 42.9],
  ],
  [
    [8.2, 41.2], [9.7, 41.1], [9.6, 39.1], [8.4, 39], [8.2, 41.2],
  ],
  [
    [12.5, 38.1], [15.6, 38.2], [15.1, 36.7], [12.5, 37.6], [12.5, 38.1],
  ],
  [
    [23.5, 35.5], [26.3, 35.2], [25.8, 34.9], [23.6, 35.2], [23.5, 35.5],
  ],
  [
    [32.3, 35.1], [34.5, 35.6], [34, 34.6], [32.4, 34.7], [32.3, 35.1],
  ],
  // Africa
  [
    [-6, 35.8], [2, 36.8], [10.5, 37.2], [11, 33.5], [15, 32.3], [20, 32.8],
    [25, 31.6], [32.3, 31.3], [33.8, 28], [35.5, 24], [38, 19], [41, 14],
    [43.4, 11.6], [49, 11.8], [51.3, 10.5], [48, 5], [41, -1.5], [39.5, -7],
    [40.5, -14], [35, -20], [33, -26], [28, -33], [20, -34.8], [18.3, -34],
    [16.5, -28.5], [14.5, -23], [12, -17], [12.2, -6], [9.3, 0.5], [9.5, 4],
    [4, 6.4], [0, 5.6], [-7.5, 4.5], [-13, 8.5], [-16.7, 13], [-17.5, 14.8],
    [-16.5, 20], [-13.2, 27.5], [-9.8, 30.5], [-6, 35.8],
  ],
  // Madagascar
  [
    [49.3, -12], [50.4, -15.5], [47.5, -25], [44, -25.2], [44, -19], [46.5, -15], [49.3, -12],
  ],
  // Asia + Middle East + Anatolia + Arabian Peninsula + India + SE Asia + Siberia
  [
    [26.2, 40], [29, 41], [35, 42], [41.5, 41.5], [45, 44], [50, 46], [56, 52],
    [60, 60], [66, 68], [72, 72], [88, 75], [105, 77], [125, 73], [145, 71],
    [165, 69], [178, 66], [170, 60], [162, 56], [156, 51], [160, 55], [150, 59],
    [141, 54], [139, 48], [135, 43], [131, 42.5], [129, 35.2], [126.5, 34.5],
    [126, 37.5], [124, 40], [121, 39], [118, 38], [122, 37], [120, 34],
    [121.8, 31], [121, 28], [118, 24.5], [114, 22.3], [110, 20.5], [106, 21],
    [108, 16], [109, 12], [105, 8.6], [103, 11], [100.5, 13.6], [99, 8],
    [103.8, 1.4], [101, 3], [98.5, 8], [97, 16], [94, 18], [92, 21.5],
    [88.5, 22], [85, 19.5], [80.3, 13], [79.8, 10], [77.5, 8.1], [75, 12],
    [72.8, 19], [70, 21], [68, 24], [62, 25.2], [56.5, 27], [51, 29.5],
    [48.5, 30], [50, 26.5], [55, 24.5], [59.8, 22.5], [55, 17], [45, 12.8],
    [43.4, 12.6], [41.5, 17], [39, 21.5], [36.5, 26], [34.8, 29.5], [33, 30],
    [34.3, 31.3], [34.8, 32.1], [35.1, 33.1], [35.8, 35.5], [36.2, 36.8],
    [33, 36.2], [29, 36.6], [27, 38.4], [26.2, 40],
  ],
  // Sri Lanka
  [
    [80, 9.7], [81.8, 7.5], [80.6, 5.9], [79.8, 7.8], [80, 9.7],
  ],
  // Japan (Hokkaido, Honshu, Kyushu)
  [
    [141.5, 45.4], [145.5, 43.3], [141, 42], [140, 42.6], [141.5, 45.4],
  ],
  [
    [140.8, 41.4], [142, 39.5], [140.9, 35.8], [139.7, 35.5], [137, 34.7],
    [135.2, 34.6], [132, 34], [130.9, 34], [132.5, 35.5], [136.7, 37.3],
    [139.5, 38.5], [140.2, 40.8], [140.8, 41.4],
  ],
  [
    [131, 33.9], [131.6, 32], [130.5, 31.2], [129.8, 33], [131, 33.9],
  ],
  // Taiwan & Philippines
  [
    [121.5, 25.3], [122, 23.5], [120.8, 21.9], [120.2, 23.5], [121.5, 25.3],
  ],
  [
    [120.5, 18.5], [122.4, 16.5], [124, 13], [121, 13.5], [119.8, 16], [120.5, 18.5],
  ],
  [
    [125.5, 9.8], [126.5, 7], [124, 6], [122, 7.5], [125.5, 9.8],
  ],
  // Indonesia & Borneo & New Guinea
  [
    [95.3, 5.6], [99.5, 3.5], [104.5, -1], [106, -5.9], [102, -4], [98, 1], [95.3, 5.6],
  ],
  [
    [106, -6], [111, -6.8], [114.5, -8.2], [112, -8.4], [106.5, -7.4], [106, -6],
  ],
  [
    [109, 1.8], [115, 5], [118.8, 4.5], [117.5, 0], [116, -3.5], [111.5, -3], [109, 1.8],
  ],
  [
    [131, -1], [136, -2], [141, -2.6], [147.5, -6], [150.5, -10.3], [146, -9.5],
    [141, -8.5], [137, -5], [133, -3.5], [131, -1],
  ],
  // Australia & Tasmania
  [
    [114, -22], [122, -17.5], [129.5, -14], [136.5, -12.2], [136, -15], [141, -16.5],
    [142.5, -10.8], [145.5, -15.5], [149, -20.5], [153.2, -26.5], [153.6, -28.8],
    [151.2, -33.9], [149.9, -37.5], [145, -38.4], [140, -37.8], [137.5, -35],
    [135.5, -34.8], [131.5, -31.5], [124, -33.8], [118, -35], [115, -34.2],
    [115.6, -32], [114, -26.5], [114, -22],
  ],
  [
    [144.7, -40.7], [148.3, -41], [147.2, -43.5], [145.4, -43], [144.7, -40.7],
  ],
  // New Zealand
  [
    [173, -34.5], [175.5, -37], [178.4, -37.7], [175.2, -41.5], [174, -39.3], [173, -34.5],
  ],
  [
    [172.7, -40.6], [174, -42], [170.5, -46], [167, -46.2], [168.5, -43.8], [172.7, -40.6],
  ],
];

let cachedPaths: string[] | null = null;

/** SVG `<path d="..." />` strings for world landmasses in 1000×460 chart space. */
export function getWorldLandmassPaths(): string[] {
  if (cachedPaths) return cachedPaths;
  cachedPaths = LANDMASS_RINGS.map((ring) =>
    ring
      .map(([lng, lat], idx) => {
        const { x, y } = projectPoint(lat, lng);
        return `${idx === 0 ? "M" : "L"} ${x} ${y}`;
      })
      .join(" ") + " Z"
  );
  return cachedPaths;
}
