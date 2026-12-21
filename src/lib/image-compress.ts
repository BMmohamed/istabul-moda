"use client";

/*
 * Browser-side image compression for every admin upload (CLAUDE.md §3.3).
 *   - resize to maxWidth (default 1200px), keep aspect ratio
 *   - encode image/webp @ quality 0.82
 *   - iOS / Safari cannot encode WebP: canvas.toBlob silently returns PNG.
 *     We detect that and fall back to image/jpeg (transparent pixels filled
 *     white, since JPEG has no alpha) with a matching .jpg extension.
 * The `store-media` bucket accepts exactly image/webp and image/jpeg.
 */

export interface CompressOptions {
  maxWidth?: number;
  quality?: number;
}

export interface CompressedImage {
  blob: Blob;
  type: "image/webp" | "image/jpeg";
  ext: "webp" | "jpg";
  width: number;
  height: number;
}

const ACCEPTED_INPUT = /^image\/(jpeg|png|webp|gif|heic|heif|avif|bmp)$/i;

export function isImageFile(file: File): boolean {
  return ACCEPTED_INPUT.test(file.type) || /\.(jpe?g|png|webp|heic|heif|avif|gif|bmp)$/i.test(file.name);
}

async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  // createImageBitmap honours EXIF orientation with imageOrientation: 'from-image'
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      // fall through to <img> (older Safari)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function compressImage(file: File, { maxWidth = 1200, quality = 0.82 }: CompressOptions = {}): Promise<CompressedImage> {
  const img = await decode(file);
  try {
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas 2d context unavailable");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img.source, 0, 0, width, height);

    const webp = await toBlob(canvas, "image/webp", quality);
    if (webp && webp.type === "image/webp") {
      return { blob: webp, type: "image/webp", ext: "webp", width, height };
    }

    // Safari/iOS fallback → JPEG on a white background (no alpha in JPEG).
    const flat = document.createElement("canvas");
    flat.width = width;
    flat.height = height;
    const fctx = flat.getContext("2d");
    if (!fctx) throw new Error("canvas 2d context unavailable");
    fctx.fillStyle = "#FFFFFF";
    fctx.fillRect(0, 0, width, height);
    fctx.drawImage(canvas, 0, 0);
    const jpeg = await toBlob(flat, "image/jpeg", quality);
    if (!jpeg) throw new Error("image encoding failed");
    return { blob: jpeg, type: "image/jpeg", ext: "jpg", width, height };
  } finally {
    img.close();
  }
}
