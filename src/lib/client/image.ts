"use client";

export type CompressedPhoto = {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
};

const MAX_SIDE = 1280;
const MAX_BYTES = 1024 * 1024; // 1 MB
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read image"));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
  });
}

/**
 * Compress a photo in the browser to JPEG, longest side ≤1280 px and ≤1 MB.
 * Tries decreasing JPEG qualities, then scales down if still too large.
 */
export async function compressImage(file: File): Promise<CompressedPhoto> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
    throw new Error("bad_type");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    if (!naturalW || !naturalH) throw new Error("bad_image");

    const scale = Math.min(1, MAX_SIDE / Math.max(naturalW, naturalH));
    let width = Math.max(1, Math.round(naturalW * scale));
    let height = Math.max(1, Math.round(naturalH * scale));

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no_canvas");

    const qualities = [0.85, 0.74, 0.62, 0.5, 0.4];
    let blob: Blob | null = null;

    for (let attempt = 0; attempt < 4; attempt++) {
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      for (const q of qualities) {
        const candidate = await canvasToBlob(canvas, q);
        if (candidate && candidate.size <= MAX_BYTES) {
          blob = candidate;
          break;
        }
        if (candidate) blob = candidate; // keep last (smallest) as fallback
      }
      if (blob && blob.size <= MAX_BYTES) break;
      width = Math.max(1, Math.round(width * 0.82));
      height = Math.max(1, Math.round(height * 0.82));
    }

    if (!blob || blob.size > MAX_BYTES) throw new Error("too_large");
    return { blob, previewUrl: URL.createObjectURL(blob), width, height };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
