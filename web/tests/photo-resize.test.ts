import { describe, expect, it } from "vitest";
import { RESIZE_JPEG_QUALITY, RESIZE_MAX_SIDE_PX, resizedSize, UNREADABLE_PHOTO_MESSAGE } from "@/lib/photo-resize";

// room-management task 13 (R7.2, K5): the size a photo is drawn at before
// upload. The drawing itself runs in the browser and is tested in
// e2e/rooms-photos.spec.ts.

describe("resizedSize", () => {
  it("brings the longest side down to 1600 px and keeps the shape", () => {
    expect(resizedSize(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(resizedSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(resizedSize(4032, 3024)).toEqual({ width: 1600, height: 1200 });
    expect(resizedSize(9000, 100)).toEqual({ width: 1600, height: 18 });
  });

  it("never makes a photo larger", () => {
    expect(resizedSize(1600, 900)).toEqual({ width: 1600, height: 900 });
    expect(resizedSize(640, 480)).toEqual({ width: 640, height: 480 });
  });

  it("keeps at least one pixel on each side", () => {
    expect(resizedSize(100000, 10)).toEqual({ width: 1600, height: 1 });
  });
});

describe("the settings of K5", () => {
  it("are 1600 px and JPEG quality 0.85, with a message naming the formats", () => {
    expect(RESIZE_MAX_SIDE_PX).toBe(1600);
    expect(RESIZE_JPEG_QUALITY).toBe(0.85);
    expect(UNREADABLE_PHOTO_MESSAGE).toBe("Berkas ini tidak bisa dibaca. Pilih foto JPEG, PNG, atau WebP.");
  });
});
