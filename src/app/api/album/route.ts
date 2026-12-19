import { NextRequest, NextResponse } from "next/server";
import { albumSourceOf, type AlbumImage, type AlbumListing } from "@/lib/album-links";

export const maxDuration = 60;

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const PLAIN_UA = "Mozilla/5.0 (compatible; DockAlbumImport/1.0)";
const MAX_IMAGES = 1000;
const RPCID = "snAcKc";

function decodeHtml(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function metaContent(html: string, prop: string): string | null {
  const a = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']+)["']`, "i"));
  const b = html.match(new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${prop}["']`, "i"));
  const v = a?.[1] ?? b?.[1];
  return v ? decodeHtml(v) : null;
}

async function fetchPage(url: string): Promise<{ html: string; finalUrl: string } | null> {
  // Follow redirects by hand so every hop stays on a recognised album host.
  // Plain UA: photos.app.goo.gl serves browsers an app-install page instead of redirecting.
  let current = url;
  for (let hop = 0; hop < 6; hop++) {
    const res = await fetch(current, {
      headers: { "User-Agent": PLAIN_UA, Accept: "text/html", "Accept-Language": "en" },
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      const next = new URL(location, current).toString();
      if (!albumSourceOf(next)) return null;
      current = next;
      continue;
    }
    if (!res.ok) return null;
    return { html: await res.text(), finalUrl: current };
  }
  return null;
}

/* ---------- Google Photos ---------- */

function gpImage(base: string, w: number, h: number, index: number): AlbumImage {
  const big = w > 0 && h > 0 ? `=w${w}-h${h}` : "=w0-h0";
  return {
    url: `${base}${big}`,
    proxyUrl: `${base}=w2560-h2560`,
    // Ends with a slice of Google's photo id, so a re-import can skip what already landed
    name: `google-photos-${String(index + 1).padStart(3, "0")}-${base.slice(-10).replace(/[^A-Za-z0-9]/g, "")}.jpg`,
  };
}

async function gpPage(id: string, key: string, token: string | undefined) {
  const body = new URLSearchParams();
  body.set("f.req", JSON.stringify([[[RPCID, JSON.stringify([id, token ?? null, null, key]), null, "generic"]]]));
  const res = await fetch("https://photos.google.com/_/PhotosUi/data/batchexecute", {
    method: "POST",
    headers: { "User-Agent": UA, "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
    body,
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) return null;
  const text = (await res.text()).replace(/^\)\]\}'\s*/, "");
  // The body is one JSON array per line (some prefixed with a length); take the one with our RPC
  for (const line of text.split("\n")) {
    if (!line.includes(RPCID)) continue;
    try {
      const list = JSON.parse(line) as unknown[][];
      const raw = list.find((e) => Array.isArray(e) && e[1] === RPCID)?.[2];
      if (typeof raw !== "string") continue;
      const parsed = JSON.parse(raw) as unknown[];
      const items = (Array.isArray(parsed?.[1]) ? parsed[1] : []) as unknown[][];
      const details = (Array.isArray(parsed?.[3]) ? parsed[3] : []) as unknown[];
      const next = typeof parsed?.[2] === "string" ? (parsed[2] as string) : undefined;
      const photos = items
        .map((it) => (Array.isArray(it?.[1]) ? (it[1] as unknown[]) : null))
        .filter((d): d is unknown[] => Boolean(d) && typeof d![0] === "string")
        .map((d) => ({ url: d[0] as string, w: Number(d[1]) || 0, h: Number(d[2]) || 0 }));
      return { photos, next, title: typeof details[1] === "string" ? (details[1] as string) : null };
    } catch {
      /* try the next line */
    }
  }
  return null;
}

/** Fallback: photos embedded in the page's AF_initDataCallback data (first page only) */
function gpFromHtml(html: string) {
  const seen = new Set<string>();
  const out: Array<{ url: string; w: number; h: number }> = [];
  const re = /\["(https:\/\/lh3\.googleusercontent\.com\/pw\/[^"\\]+)",(\d+),(\d+)/g;
  for (const m of html.matchAll(re)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    out.push({ url: m[1], w: Number(m[2]), h: Number(m[3]) });
  }
  return out;
}

async function listGooglePhotos(link: string): Promise<AlbumListing | null> {
  const page = await fetchPage(link);
  if (!page) return null;
  const { html, finalUrl } = page;
  const canonical = html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/)?.[1];
  const albumUrl = new URL(decodeHtml(canonical ?? finalUrl));
  const id = albumUrl.pathname.split("/").filter(Boolean).pop() ?? "";
  const key =
    albumUrl.searchParams.get("key") ??
    new URL(finalUrl).searchParams.get("key") ??
    html.match(/key=([^"&]+)/)?.[1] ??
    "";
  const title = metaContent(html, "og:title");

  let photos: Array<{ url: string; w: number; h: number }> = [];
  if (id && key) {
    let token: string | undefined;
    for (let i = 0; i < 40 && photos.length < MAX_IMAGES; i++) {
      const p = await gpPage(id, key, token).catch(() => null);
      if (!p) break;
      photos.push(...p.photos);
      token = p.next;
      if (!token) break;
    }
  }
  if (photos.length === 0) photos = gpFromHtml(html);
  const seen = new Set<string>();
  photos = photos.filter((p) => !seen.has(p.url) && seen.add(p.url));
  return {
    source: "google-photos",
    title,
    images: photos.slice(0, MAX_IMAGES).map((p, i) => gpImage(p.url, p.w, p.h, i)),
  };
}

/* ---------- Albo (and other public album pages) ---------- */

const IMG_URL = /https?:\/\/[^\s"'<>()\\]+?\.(?:jpe?g|png|webp|gif|avif)(?:\?[^\s"'<>()\\]*)?/gi;

async function listGenericAlbum(link: string): Promise<AlbumListing | null> {
  const page = await fetchPage(link);
  if (!page) return null;
  const { html, finalUrl } = page;
  const found: string[] = [];
  const add = (raw: string | null | undefined) => {
    if (!raw) return;
    try {
      const abs = new URL(decodeHtml(raw).replace(/\\u002F/g, "/").replace(/\\\//g, "/"), finalUrl).toString();
      if (!found.includes(abs)) found.push(abs);
    } catch {
      /* skip */
    }
  };
  for (const m of html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) add(m[1]);
  for (const m of html.replace(/\\\//g, "/").matchAll(IMG_URL)) add(m[0]);
  if (found.length === 0) add(metaContent(html, "og:image"));
  const images = found
    .filter((u) => !/(favicon|logo|icon|sprite|avatar|apple-touch)/i.test(u))
    .slice(0, MAX_IMAGES)
    .map((u, i) => ({
      url: u,
      proxyUrl: u,
      name: `albo-${String(i + 1).padStart(3, "0")}-${(new URL(u).pathname.split("/").pop() ?? "").slice(-40)}`,
    }));
  return { source: "albo", title: metaContent(html, "og:title"), images };
}

export async function GET(req: NextRequest) {
  const link = req.nextUrl.searchParams.get("url") ?? "";
  const source = albumSourceOf(link);
  if (!source) return NextResponse.json({ error: "Not a supported album link." }, { status: 400 });
  try {
    const listing = source === "google-photos" ? await listGooglePhotos(link) : await listGenericAlbum(link);
    if (!listing) return NextResponse.json({ error: "Album unavailable." }, { status: 502 });
    return NextResponse.json(listing, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch {
    return NextResponse.json({ error: "Album unavailable." }, { status: 502 });
  }
}
