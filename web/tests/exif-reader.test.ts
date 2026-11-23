import { describe, expect, it } from "vitest";
import { rawExif } from "./fixtures/exif-reader";

// room-management task 13: the raw EXIF reader of the photo tests. Every
// file here is a fixed list of bytes written in this test, not made by the
// photo generator (tests/fixtures/exif-photo.ts) or by sharp.

const SOI = [0xff, 0xd8];
const EOI = [0xff, 0xd9];
// A segment that is not EXIF, as JFIF writes it: APP0 "JFIF\0" and 9 bytes.
const APP0 = [0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 1, 1, 0, 0, 1, 0, 1, 0, 0];
const EXIF_HEADER = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00];

const u16be = (value: number) => [(value >> 8) & 0xff, value & 0xff];
const u16le = (value: number) => [value & 0xff, (value >> 8) & 0xff];
const u32le = (value: number) => [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >> 24) & 0xff];

function app1(tiff: number[]): number[] {
  const body = [...EXIF_HEADER, ...tiff];
  return [0xff, 0xe1, ...u16be(body.length + 2), ...body];
}

// Little-endian TIFF: IFD0 at offset 8 with Orientation 6, and, with GPS,
// a GPS IFD holding a latitude entry.
function tiffLittle(options: { gps: boolean }): number[] {
  const count = options.gps ? 2 : 1;
  const gpsOffset = 8 + 2 + count * 12 + 4;
  const ifd0 = [
    ...u16le(count),
    ...u16le(0x0112), ...u16le(3), ...u32le(1), ...u16le(6), 0, 0,
    ...(options.gps ? [...u16le(0x8825), ...u16le(4), ...u32le(1), ...u32le(gpsOffset)] : []),
    ...u32le(0),
  ];
  const gps = options.gps
    ? [...u16le(1), ...u16le(0x0002), ...u16le(5), ...u32le(3), ...u32le(gpsOffset + 18), ...u32le(0), ...new Array(24).fill(0)]
    : [];
  return [0x49, 0x49, 42, 0, ...u32le(8), ...ifd0, ...gps];
}

// The same Orientation in big-endian ("MM") byte order.
const TIFF_BIG = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 3, 0, 0, 0, 0, 0, 0];

const jpeg = (...segments: number[][]) => new Uint8Array([...SOI, ...segments.flat(), 0xff, 0xda, 0, 2, ...EOI]);

describe("rawExif", () => {
  it("finds nothing in a JPEG without EXIF", () => {
    expect(rawExif(jpeg(APP0))).toEqual({ hasExif: false, orientation: null, hasGps: false });
  });

  it("reads Orientation without GPS, after a JFIF segment", () => {
    expect(rawExif(jpeg(APP0, app1(tiffLittle({ gps: false }))))).toEqual({ hasExif: true, orientation: 6, hasGps: false });
  });

  it("finds the GPS IFD and its latitude", () => {
    expect(rawExif(jpeg(app1(tiffLittle({ gps: true }))))).toEqual({ hasExif: true, orientation: 6, hasGps: true });
  });

  it("reads big-endian EXIF", () => {
    expect(rawExif(jpeg(app1(TIFF_BIG)))).toEqual({ hasExif: true, orientation: 3, hasGps: false });
  });

  it("reads the EXIF chunk of a WebP file, and a WebP file without one", () => {
    const tiff = tiffLittle({ gps: true });
    const chunk = (name: string, data: number[]) => [...name].map((c) => c.charCodeAt(0)).concat(u32le(data.length), data, data.length % 2 ? [0] : []);
    const webp = (...chunks: number[][]) => {
      const body = [..."WEBP"].map((c) => c.charCodeAt(0)).concat(...chunks);
      return new Uint8Array([...[..."RIFF"].map((c) => c.charCodeAt(0)), ...u32le(body.length), ...body]);
    };
    const vp8 = chunk("VP8 ", [1, 2, 3]);
    expect(rawExif(webp(vp8))).toEqual({ hasExif: false, orientation: null, hasGps: false });
    expect(rawExif(webp(vp8, chunk("EXIF", tiff)))).toEqual({ hasExif: true, orientation: 6, hasGps: true });
    expect(rawExif(webp(vp8, chunk("EXIF", [...EXIF_HEADER, ...tiff])))).toEqual({ hasExif: true, orientation: 6, hasGps: true });
  });

  it("refuses a file that is neither JPEG nor WebP", () => {
    expect(() => rawExif(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toThrow("Not a JPEG or WebP file.");
  });
});
