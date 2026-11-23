// Makes a room photo smaller in the browser before it is uploaded
// (room-management R7.2, R7.3, R7.8; design K5). The photo is decoded with
// its EXIF orientation applied, drawn on a canvas with its longest side at
// most 1600 px (never larger than it was), and encoded again as JPEG at
// quality 0.85. The canvas keeps no metadata, so neither the orientation tag
// nor GPS coordinates are sent. Nothing is written to browser storage, and
// the original file is never sent when this succeeds. The server still
// checks the format and size and turns the photo upright again
// (project-foundation 11.4, 11.10).

export const RESIZE_MAX_SIDE_PX = 1600;
export const RESIZE_JPEG_QUALITY = 0.85;

export const UNREADABLE_PHOTO_MESSAGE = "Berkas ini tidak bisa dibaca. Pilih foto JPEG, PNG, atau WebP.";

// The size to draw at: the longest side at most `max`, the shape kept.
export function resizedSize(width: number, height: number, max: number = RESIZE_MAX_SIDE_PX): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= max) return { width, height };
  const scale = max / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export type ResizeResult = { ok: true; blob: Blob; width: number; height: number } | { ok: false; message: string };

export async function resizeForUpload(file: Blob): Promise<ResizeResult> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return { ok: false, message: UNREADABLE_PHOTO_MESSAGE };
  }
  try {
    const size = resizedSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) return { ok: false, message: UNREADABLE_PHOTO_MESSAGE };
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", RESIZE_JPEG_QUALITY));
    if (!blob) return { ok: false, message: UNREADABLE_PHOTO_MESSAGE };
    return { ok: true, blob, ...size };
  } finally {
    bitmap.close();
  }
}
