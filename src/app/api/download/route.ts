import { NextRequest, NextResponse } from "next/server";

function isAllowedRemoteImageUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "0.0.0.0" ||
      h === "::1" ||
      h.startsWith("10.") ||
      h.startsWith("192.168.") ||
      h === "169.254.169.254"
    ) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const urlParam = req.nextUrl.searchParams.get("url");
  const filenameParam = req.nextUrl.searchParams.get("filename") || "dock-cargo";

  const safeUrl = urlParam ? isAllowedRemoteImageUrl(urlParam) : null;
  if (!safeUrl) {
    return NextResponse.json({ error: "Invalid download URL." }, { status: 400 });
  }

  try {
    const upstream = await fetch(safeUrl.toString(), {
      headers: {
        // Some image hosts refuse requests without a browser-like agent
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
        Accept: "image/webp,image/png,image/jpeg,image/*;q=0.8,*/*;q=0.5",
      },
      signal: AbortSignal.timeout(20000),
    });
    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Upstream image unavailable." },
        { status: 502 }
      );
    }

    const contentType = upstream.headers.get("content-type") || "image/png";
    const ext = contentType.includes("webp")
      ? "webp"
      : contentType.includes("jpeg") || contentType.includes("jpg")
      ? "jpg"
      : contentType.includes("svg")
      ? "svg"
      : "png";

    const cleanBase = filenameParam
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80) || "dock-cargo";
    const finalName = cleanBase.includes(".") ? cleanBase : `${cleanBase}.${ext}`;

    const bytes = await upstream.arrayBuffer();
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${finalName}"`,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to stream original image." },
      { status: 500 }
    );
  }
}
