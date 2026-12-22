import type { CargoImage, CargoItem } from "./types.ts";
import { resolveVideoUrl } from "./dock-utils.ts";

/**
 * Client-side Canvas thumbnail generator + perceptual dominant color extractor.
 * Uses native Web Canvas API — zero external image-processing dependencies.
 */

export interface ProcessedClientImage {
  thumbDataUrl: string;
  thumbBlob: Blob;
  width: number;
  height: number;
  dominantColors: string[];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
      .toUpperCase()
  );
}

export async function processImageOnClient(
  file: File | Blob
): Promise<ProcessedClientImage> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = (err) => reject(err);
      el.src = bitmapUrl;
    });

    const width = img.naturalWidth || img.width || 800;
    const height = img.naturalHeight || img.height || 600;
    const maxEdge = 900;
    const scale = Math.min(1, maxEdge / Math.max(width, height));
    const tw = Math.max(1, Math.round(width * scale));
    const th = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = tw;
    canvas.height = th;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable");
    }
    ctx.drawImage(img, 0, 0, tw, th);

    // Sample a compact 24x24 grid for dominant quantized colors
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 24;
    sampleCanvas.height = 24;
    const sctx = sampleCanvas.getContext("2d", { willReadFrequently: true });
    const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();

    if (sctx) {
      sctx.drawImage(img, 0, 0, 24, 24);
      const { data } = sctx.getImageData(0, 0, 24, 24);
      for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3];
        if (a < 128) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const key = `${Math.floor(r / 32)}-${Math.floor(g / 32)}-${Math.floor(b / 32)}`;
        const prev = buckets.get(key);
        if (prev) {
          prev.count += 1;
          prev.r += r;
          prev.g += g;
          prev.b += b;
        } else {
          buckets.set(key, { count: 1, r, g, b });
        }
      }
    }

    const dominantColors = Array.from(buckets.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 4)
      .map((b) => rgbToHex(b.r / b.count, b.g / b.count, b.b / b.count));

    const thumbDataUrl = canvas.toDataURL("image/webp", 0.84);
    const thumbBlob = await new Promise<Blob>((resolve) => {
      canvas.toBlob(
        (blob) => resolve(blob ?? file),
        "image/webp",
        0.84
      );
    });

    return {
      thumbDataUrl,
      thumbBlob,
      width,
      height,
      dominantColors: dominantColors.length > 0 ? dominantColors : ["#242628"],
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024;
export const MAX_EXTRA_IMAGES = 30;

const IMAGE_EXT = /\.(webp|png|jpe?g|gif|avif|svg|bmp|ico|heic|heif)$/i;
const VIDEO_EXT = /\.(mp4|mov|webm|m4v|mkv|avi)$/i;
const TEXT_EXT = /\.(md|markdown|txt|csv|tsv|json|ya?ml|xml|html?|css|js|ts|tsx|jsx|py|rtf)$/i;

export function isImageFile(file: { type?: string | null; name?: string | null }): boolean {
  return Boolean(
    (file.type && file.type.startsWith("image/")) ||
      (file.name && IMAGE_EXT.test(file.name))
  );
}

/** Chrome and Firefox still cannot decode HEIC/HEIF in an <img>. */
export function isHeicLike(file: { type?: string | null; name?: string | null }): boolean {
  return Boolean(
    (file.type && /heic|heif/i.test(file.type)) ||
      (file.name && /\.(heic|heif)$/i.test(file.name))
  );
}

interface PreviewSource {
  kind?: string;
  mimeType?: string | null;
  fileName?: string | null;
  thumbUrl?: string | null;
  downloadUrl?: string | null;
  sourceUrl?: string | null;
  bookMeta?: { coverUrl?: string | null } | null;
  linkMeta?: { previewImage?: string | null } | null;
}

function distinctUrls(urls: Array<string | null | undefined | false>): string[] {
  return [...new Set(urls.filter((u): u is string => Boolean(u)))];
}

/** Every URL that can stand in for the item on a card, best first. Skips HEIC originals, which browsers can't draw. */
export function previewCandidates(item: PreviewSource): string[] {
  if (item.kind === "file") return distinctUrls([item.thumbUrl]);
  return distinctUrls([
    item.thumbUrl,
    item.kind === "image" && !isHeicLike({ type: item.mimeType, name: item.fileName }) && item.downloadUrl,
    item.bookMeta?.coverUrl,
    item.linkMeta?.previewImage,
    resolveVideoUrl(item.sourceUrl)?.thumbUrl,
  ]);
}

export function browserPreviewUrl(item: PreviewSource): string | null {
  return previewCandidates(item)[0] ?? null;
}

/** True for images we hold ourselves. Anything else sits on someone else's server and can expire. */
export function isStoredImageUrl(url: string): boolean {
  if (url.startsWith("data:")) return true;
  try {
    const host = new URL(url).hostname;
    return host === "firebasestorage.googleapis.com" || host === "storage.googleapis.com" || host.endsWith(".firebasestorage.app");
  } catch {
    return false;
  }
}

/** Remote preview URLs worth copying into Storage; empty when the item already has its own thumbnail. */
export function remotePreviewsToStore(item: PreviewSource): string[] {
  if (item.kind !== "link" && item.kind !== "book") return [];
  if (item.thumbUrl && isStoredImageUrl(item.thumbUrl)) return [];
  return distinctUrls([item.thumbUrl, item.bookMeta?.coverUrl, item.linkMeta?.previewImage]).filter(
    (u) => /^https?:/i.test(u) && !isStoredImageUrl(u)
  );
}

type SlideSource = Partial<Pick<CargoImage, "thumbUrl" | "downloadUrl" | "mimeType" | "fileName">>;

/** Slide URLs for small previews: thumbnail first, then the original. */
export function cargoImageThumbUrls(img: SlideSource): string[] {
  return distinctUrls([img.thumbUrl, !isHeicLike({ type: img.mimeType, name: img.fileName }) && img.downloadUrl]);
}

/** Slide URLs for full size: original first, then the thumbnail. */
export function cargoImageFullUrls(img: SlideSource): string[] {
  return distinctUrls([!isHeicLike({ type: img.mimeType, name: img.fileName }) && img.downloadUrl, img.thumbUrl]);
}

export function cargoImageThumbUrl(img: SlideSource): string | null {
  return cargoImageThumbUrls(img)[0] ?? null;
}

/** Unified ordered list of slides ([cover, ...extraImages]) for inspector & edit gallery. */
export function getCargoImages(item: CargoItem): CargoImage[] {
  if (item.kind === "file") return [];
  const primaryPreview = browserPreviewUrl(item);
  const hasPrimary = Boolean(primaryPreview || item.downloadUrl || item.storagePath);
  const primary: CargoImage[] = hasPrimary
    ? [
        {
          id: "primary",
          storagePath: item.storagePath ?? null,
          downloadUrl: item.downloadUrl ?? null,
          thumbUrl: item.thumbUrl ?? item.bookMeta?.coverUrl ?? item.linkMeta?.previewImage ?? null,
          fileName: item.fileName ?? null,
          mimeType: item.mimeType ?? null,
          fileSize: item.fileSize ?? null,
          width: item.width ?? null,
          height: item.height ?? null,
        },
      ]
    : [];
  return [...primary, ...(item.extraImages ?? [])];
}

/** Projects an ordered slide list back onto CargoItem (index 0 = cover, rest = extraImages). */
export function applyCargoImages(item: CargoItem, images: CargoImage[]): CargoItem {
  if (images.length === 0) return { ...item, extraImages: [] };
  const [cover, ...rest] = images;
  return {
    ...item,
    storagePath: cover.storagePath ?? null,
    downloadUrl: cover.downloadUrl ?? null,
    thumbUrl: cover.thumbUrl ?? null,
    fileName: cover.fileName ?? null,
    mimeType: cover.mimeType ?? null,
    fileSize: cover.fileSize ?? null,
    width: cover.width ?? null,
    height: cover.height ?? null,
    extraImages: rest.slice(0, MAX_EXTRA_IMAGES).map((img, idx) => ({
      id: img.id === "primary" ? `img-orig-${Date.now()}-${idx}` : img.id,
      storagePath: img.storagePath ?? null,
      downloadUrl: img.downloadUrl ?? null,
      thumbUrl: img.thumbUrl ?? null,
      fileName: img.fileName ?? null,
      mimeType: img.mimeType ?? null,
      fileSize: img.fileSize ?? null,
      width: img.width ?? null,
      height: img.height ?? null,
    })),
  };
}

/** Derives companion WebP thumbnail Storage path for either `original.{ext}` or `img-{id}.{ext}`. */
export function thumbStoragePathFor(storagePath: string): string | null {
  if (/\/original\.[^/]+$/.test(storagePath)) {
    return storagePath.replace(/\/original\.[^/]+$/, "/thumb.webp");
  }
  if (/\/img-[^/]+\.[^/]+$/.test(storagePath) && !storagePath.endsWith("-thumb.webp")) {
    return storagePath.replace(/\.[^/.]+$/, "-thumb.webp");
  }
  return null;
}

// ponytail: wasm only after the browser fails to decode; heic-to, not heic2any (its libheif rejects current iPhone files)
async function heicToJpeg(file: Blob): Promise<Blob> {
  const { heicTo } = await import("heic-to/next");
  const blob = await heicTo({ blob: file, type: "image/jpeg", quality: 0.86 });
  if (!(blob instanceof Blob)) throw new Error("heic");
  return blob;
}

export function inferMimeType(file: { type?: string | null; name?: string | null }): string | null {
  if (file.type && file.type.trim()) return file.type.trim();
  const ext = file.name?.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "pdf") return "application/pdf";
  if (ext === "webp") return "image/webp";
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "gif") return "image/gif";
  if (ext === "svg") return "image/svg+xml";
  if (ext === "avif") return "image/avif";
  if (ext === "heic" || ext === "heif") return "image/heic";
  if (ext === "mp4" || ext === "m4v") return "video/mp4";
  if (ext === "webm") return "video/webm";
  if (ext === "mov") return "video/quicktime";
  if (ext === "mp3") return "audio/mpeg";
  if (ext === "wav") return "audio/wav";
  return null;
}

export function isTextFile(file: { type: string; name: string }) {
  return file.type.startsWith("text/") || TEXT_EXT.test(file.name);
}

function captureVideoFrame(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  return new Promise<Blob>((resolve, reject) => {
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(1, (video.duration || 0) / 4);
    };
    video.onseeked = () => {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 360;
      canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("frame"))), "image/webp", 0.84);
    };
    video.onerror = () => reject(new Error("video"));
    video.src = url;
  }).finally(() => URL.revokeObjectURL(url));
}

/**
 * Best-effort visual preview for any upload: images and video poster frames get a thumbnail + colors,
 * text-like files get an excerpt. Anything else (PDF, docx, zip…) gets neither.
 * ponytail: no PDF first-page render; that needs pdf.js (~1 MB). Add it if PDFs become the main cargo.
 */
export async function previewFile(
  file: File
): Promise<{ image: ProcessedClientImage | null; excerpt: string | null }> {
  const isImg = isImageFile(file);
  const isVid = file.type.startsWith("video/") || VIDEO_EXT.test(file.name);
  const image = isImg
    ? await processImageOnClient(file).catch(async () => {
        if (!isHeicLike(file)) return null;
        try {
          return await processImageOnClient(await heicToJpeg(file));
        } catch {
          return null;
        }
      })
    : isVid
    ? await captureVideoFrame(file).then(processImageOnClient).catch(() => null)
    : null;
  const excerpt = isTextFile(file) ? (await file.slice(0, 4000).text()).trim() || null : null;
  return { image, excerpt };
}
