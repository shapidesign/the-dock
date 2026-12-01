import { NextRequest, NextResponse } from "next/server";
import {
  extractXStatusId,
  resolveVideoUrl,
  xTweetEmbedUrl,
  type CargoVideoSource,
} from "@/lib/dock-utils";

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

const STREAM_EXT = /\.(mp4|m4v|webm|mov|ogv|m3u8)(\?|$)/i;

async function fetchJson<T>(url: string, timeoutMs = 4500): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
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

    // 1. X / Twitter: x.com serves an empty JS shell, so query public FixTweet API for text, thumb & native MP4
    const xId = extractXStatusId(safeUrl.toString());
    if (xId) {
      const fx = await fetchJson<{
        tweet?: {
          url?: string;
          text?: string;
          author?: { name?: string; screen_name?: string };
          media?: {
            videos?: Array<{ url?: string; thumbnail_url?: string; width?: number; height?: number }>;
            photos?: Array<{ url?: string }>;
          };
        };
      }>(`https://api.fxtwitter.com/i/status/${xId}`);
      const tw = fx?.tweet;
      if (tw) {
        const vid = tw.media?.videos?.[0];
        const safeVid = vid?.url ? isSafePublicUrl(vid.url) : null;
        const video: CargoVideoSource | null = safeVid
          ? {
              kind: "video",
              src: safeVid.toString(),
              fallbackIframeSrc: xTweetEmbedUrl(xId),
              aspect: vid?.height && vid?.width && vid.height > vid.width * 1.1 ? "9/16" : "16/9",
              provider: "X",
              thumbUrl: vid?.thumbnail_url,
            }
          : null;
        const rawText = (tw.text || "").trim();
        const author = tw.author?.name || tw.author?.screen_name || null;
        return NextResponse.json({
          url: safeUrl.toString(),
          title: (rawText.split("\n")[0] || (author ? `${author} ב־X` : "פוסט ב־X")).slice(0, 280),
          siteName: "x.com",
          excerpt: rawText ? rawText.slice(0, 900) : null,
          previewImage: vid?.thumbnail_url || tw.media?.photos?.[0]?.url || null,
          author: author ? author.slice(0, 100) : null,
          video,
        });
      }
    }

    // 2. Fetch page (follows short-link redirects like vm.tiktok.com, fb.watch, pin.it, v.redd.it, youtu.be)
    const response = await fetch(safeUrl.toString(), {
      signal: AbortSignal.timeout(6500),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    }).catch(() => null);

    const finalUrl = (response?.url ? isSafePublicUrl(response.url) : null) ?? safeUrl;
    const host = finalUrl.hostname.toLowerCase().replace(/^www\./, "");
    const html = response ? (await response.text().catch(() => "")).slice(0, 180_000) : "";

    let title =
      extractMeta(html, [
        /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
        /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i,
        /<title[^>]*>([^<]+)<\/title>/i,
      ]) || "";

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
        previewImage = isSafePublicUrl(new URL(rawImage, finalUrl).toString())?.toString() ?? null;
      } catch {
        previewImage = null;
      }
    }

    const siteName =
      extractMeta(html, [
        /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i,
      ]) || host;

    let author = extractMeta(html, [
      /<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+property=["']article:author["'][^>]+content=["']([^"']+)["']/i,
    ]);

    let video: CargoVideoSource | null = resolveVideoUrl(finalUrl.toString());

    // 3. First-party oEmbeds for YouTube, TikTok & Vimeo (reliable titles, creators, thumbnails & unlisted Vimeo hashes)
    const oembedEndpoint =
      host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be"
        ? `https://www.youtube.com/oembed?url=${encodeURIComponent(finalUrl.toString())}&format=json`
        : host === "tiktok.com" || host === "m.tiktok.com"
        ? `https://www.tiktok.com/oembed?url=${encodeURIComponent(finalUrl.toString())}`
        : host === "vimeo.com" || host === "player.vimeo.com"
        ? `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(finalUrl.toString())}`
        : null;

    if (oembedEndpoint) {
      const oe = await fetchJson<{
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
        html?: string;
        width?: number;
        height?: number;
      }>(oembedEndpoint, 4000);
      if (oe) {
        if (oe.title && (!title || /^(YouTube|TikTok)/i.test(title) || title === "- YouTube")) {
          title = oe.title;
        }
        if (oe.author_name && !author) author = oe.author_name;
        if (oe.thumbnail_url && !previewImage) {
          previewImage = isSafePublicUrl(oe.thumbnail_url)?.toString() ?? previewImage;
        }
        if (host.includes("vimeo") && oe.html) {
          const iframeSrc = /src=["']([^"']+)["']/.exec(oe.html)?.[1]?.replace(/\\\//g, "/");
          const safeSrc = iframeSrc ? isSafePublicUrl(iframeSrc) : null;
          if (safeSrc) {
            video = { kind: "iframe", src: safeSrc.toString(), aspect: "16/9", provider: "Vimeo" };
          }
        }
      }
    }

    // 4. Reddit video posts (/r/.../comments/ID or redirected v.redd.it) -> embed.reddit.com (keeps audio track intact)
    if (host.endsWith("reddit.com")) {
      const rm = /^\/r\/[^/]+\/comments\/([A-Za-z0-9]+)/.exec(finalUrl.pathname);
      if (rm) {
        const wasVReddit = safeUrl.hostname.toLowerCase() === "v.redd.it";
        const rj = await fetchJson<
          Array<{ data?: { children?: Array<{ data?: { is_video?: boolean; post_hint?: string; title?: string; thumbnail?: string } }> } }>
        >(`https://www.reddit.com/comments/${rm[1]}.json?raw_json=1`, 3500);
        const post = rj?.[0]?.data?.children?.[0]?.data;
        if (post?.title && !title) title = post.title;
        if (wasVReddit || post?.is_video || post?.post_hint?.includes("video")) {
          video = {
            kind: "iframe",
            src: `https://embed.reddit.com${finalUrl.pathname}?embed=true&theme=dark`,
            aspect: "16/9",
            provider: "Reddit",
          };
        }
      }
    }

    // 5. OpenGraph / Twitter direct stream video (Dribbble MP4 shots, Pinterest video pins, Mastodon, Tumblr, portfolios)
    if (!video && html) {
      const rawVideo = extractMeta(html, [
        /<meta[^>]+property=["']og:video:secure_url["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video:secure_url["']/i,
        /<meta[^>]+property=["']og:video:url["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+property=["']og:video["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video["']/i,
        /<meta[^>]+name=["']twitter:player:stream["'][^>]+content=["']([^"']+)["']/i,
      ]);
      const videoType = extractMeta(html, [
        /<meta[^>]+property=["']og:video:type["'][^>]+content=["']([^"']+)["']/i,
        /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:video:type["']/i,
      ]);
      if (rawVideo) {
        const resolvedVid = (() => {
          try {
            return isSafePublicUrl(new URL(rawVideo, finalUrl).toString());
          } catch {
            return null;
          }
        })();
        if (resolvedVid && (STREAM_EXT.test(resolvedVid.pathname) || videoType?.toLowerCase().startsWith("video/"))) {
          const vw = Number(extractMeta(html, [/<meta[^>]+property=["']og:video:width["'][^>]+content=["'](\d+)["']/i]) || 0);
          const vh = Number(extractMeta(html, [/<meta[^>]+property=["']og:video:height["'][^>]+content=["'](\d+)["']/i]) || 0);
          video = {
            kind: "video",
            src: resolvedVid.toString(),
            aspect: vh > vw * 1.1 && vw > 0 ? "9/16" : "16/9",
            provider: siteName.slice(0, 60),
          };
        }
      }
    }

    if (host === "tiktok.com" || host === "m.tiktok.com") {
      const handle = /^\/@([^/]+)\/video\//.exec(finalUrl.pathname)?.[1];
      if (handle && !author) author = handle;
      if (!title || /^TikTok/i.test(title)) title = handle ? `${handle} ב־TikTok` : "סרטון ב־TikTok";
    } else if ((host === "instagram.com" || host === "instagr.am") && (!title || /^Instagram/i.test(title))) {
      title = finalUrl.pathname.includes("/reel") ? "Reel ב־Instagram" : "פוסט ב־Instagram";
    }

    if (!previewImage && video?.thumbUrl) {
      previewImage = video.thumbUrl;
    }

    return NextResponse.json({
      url: finalUrl.toString(),
      title: (title || finalUrl.hostname).slice(0, 280),
      siteName: siteName.slice(0, 120),
      excerpt: excerpt ? excerpt.slice(0, 900) : null,
      previewImage,
      author: author ? author.slice(0, 100) : null,
      video,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not unfurl link metadata; saving raw URL instead." },
      { status: 200 }
    );
  }
}
