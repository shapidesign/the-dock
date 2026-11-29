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
        // Quantize into 32-step buckets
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

export async function fileToDataUrl(file: File | Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
