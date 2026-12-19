/**
 * Shared-album links (Google Photos, Albo) that the dock unpacks into separate image cargo
 * instead of saving as one link card.
 */

export type AlbumSource = "google-photos" | "albo";

export interface AlbumImage {
  /** Full-size image URL */
  url: string;
  /** A smaller copy, small enough to pass through our own proxy */
  proxyUrl: string;
  name: string;
}

export interface AlbumListing {
  source: AlbumSource;
  title: string | null;
  images: AlbumImage[];
}

export function albumSourceOf(raw: string): AlbumSource | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const h = u.hostname.toLowerCase().replace(/^www\./, "");
  if (h === "photos.app.goo.gl") return "google-photos";
  if (h === "goo.gl" && u.pathname.startsWith("/photos/")) return "google-photos";
  if (h === "photos.google.com" && /^\/(u\/\d+\/)?share\//.test(u.pathname)) return "google-photos";
  if (/(^|\.)albo\.(inc|app|so|co|com)$/.test(h)) return "albo";
  return null;
}
