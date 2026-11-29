import { NextRequest, NextResponse } from "next/server";

function isSafePublicUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "0.0.0.0" ||
      host === "::1" ||
      host.endsWith(".local") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host === "169.254.169.254"
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractMeta(html: string, patterns: RegExp[]): string | null {
  for (const re of patterns) {
    const match = html.match(re);
    if (match?.[1]) {
      return match[1]
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .trim();
    }
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string };
    const safeUrl = body.url ? isSafePublicUrl(body.url) : null;
    if (!safeUrl) {
      return NextResponse.json(
        { error: "Provide a valid public http(s) URL." },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    const response = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent": "TheDockCatalogBot/1.0 (+https://localhost)",
        Accept: "text/html,application/xhtml+xml",
      },
    }).finally(() => clearTimeout(timeout));

    const html = (await response.text()).slice(0, 160_000);

    const title =
      extractMeta(html, [
        /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
        /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i,
        /<title[^>]*>([^<]+)<\/title>/i,
      ]) || safeUrl.hostname;

    const excerpt = extractMeta(html, [
      /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i,
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
    ]);

    const rawImage = extractMeta(html, [
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    ]);

    let previewImage: string | null = null;
    if (rawImage) {
      try {
        previewImage = new URL(rawImage, safeUrl).toString();
      } catch {
        previewImage = null;
      }
    }

    const siteName =
      extractMeta(html, [
        /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i,
      ]) || safeUrl.hostname.replace(/^www\./, "");

    const author = extractMeta(html, [
      /<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+property=["']article:author["'][^>]+content=["']([^"']+)["']/i,
    ]);

    return NextResponse.json({
      url: safeUrl.toString(),
      title: title.slice(0, 280),
      siteName: siteName.slice(0, 120),
      excerpt: excerpt ? excerpt.slice(0, 900) : null,
      previewImage,
      author: author ? author.slice(0, 100) : null,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not unfurl link metadata; saving raw URL instead." },
      { status: 200 }
    );
  }
}
