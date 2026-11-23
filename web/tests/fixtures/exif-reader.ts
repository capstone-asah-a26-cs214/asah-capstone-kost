// Reads the raw EXIF block of a JPEG or WebP file byte by byte, without
// sharp or any other image library (room-management task 13; owner,
// 23 November 2026: the photo test checks GPS and orientation with a reader
// that is not the code that wrote them). Only what the tests need: whether
// there is EXIF at all, the Orientation tag of IFD0, and whether a GPS IFD
// with a latitude or longitude is present.

export type RawExif = { hasExif: boolean; orientation: number | null; hasGps: boolean };

const NONE: RawExif = { hasExif: false, orientation: null, hasGps: false };

const TAG_ORIENTATION = 0x0112;
const TAG_GPS_IFD = 0x8825;
const TAG_GPS_LATITUDE = 0x0002;
const TAG_GPS_LONGITUDE = 0x0004;

export function rawExif(file: Uint8Array): RawExif {
  if (file[0] === 0xff && file[1] === 0xd8) return jpegExif(file);
  if (ascii(file, 0, 4) === "RIFF" && ascii(file, 8, 4) === "WEBP") return webpExif(file);
  throw new Error("Not a JPEG or WebP file.");
}

function ascii(bytes: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(start, start + length));
}

// JPEG: segments after the start marker, each 0xFF, a marker byte, and a
// big-endian length that counts itself. EXIF is an APP1 segment that starts
// with "Exif\0\0". The search stops at the start of the image data.
function jpegExif(file: Uint8Array): RawExif {
  let at = 2;
  while (at + 4 <= file.length) {
    if (file[at] !== 0xff) throw new Error(`No JPEG marker at byte ${at}.`);
    const marker = file[at + 1];
    if (marker === 0xff) {
      at += 1; // fill byte
      continue;
    }
    if (marker === 0xda || marker === 0xd9) return NONE;
    const length = (file[at + 2] << 8) | file[at + 3];
    const body = file.subarray(at + 4, at + 2 + length);
    if (marker === 0xe1 && ascii(body, 0, 6) === "Exif\0\0") return tiffExif(body.subarray(6));
    at += 2 + length;
  }
  return NONE;
}

// WebP: RIFF chunks, each a four-letter name, a little-endian size, and the
// data, padded to an even length. EXIF is the "EXIF" chunk, holding a TIFF
// block, sometimes after "Exif\0\0".
function webpExif(file: Uint8Array): RawExif {
  let at = 12;
  while (at + 8 <= file.length) {
    const name = ascii(file, at, 4);
    const size = file[at + 4] | (file[at + 5] << 8) | (file[at + 6] << 16) | (file[at + 7] << 24);
    const data = file.subarray(at + 8, at + 8 + size);
    if (name === "EXIF") return tiffExif(ascii(data, 0, 6) === "Exif\0\0" ? data.subarray(6) : data);
    at += 8 + size + (size % 2);
  }
  return NONE;
}

// TIFF: "II" (little-endian) or "MM" (big-endian), 42, the offset of IFD0.
// An IFD is a count, then 12-byte entries: tag, type, count, value or offset.
function tiffExif(tiff: Uint8Array): RawExif {
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const order = ascii(tiff, 0, 2);
  if (order !== "II" && order !== "MM") throw new Error("EXIF without a TIFF byte order.");
  const little = order === "II";
  if (view.getUint16(2, little) !== 42) throw new Error("EXIF without the TIFF number 42.");
  const entries = (offset: number) => {
    const count = view.getUint16(offset, little);
    return Array.from({ length: count }, (_, index) => {
      const entry = offset + 2 + index * 12;
      return {
        tag: view.getUint16(entry, little),
        type: view.getUint16(entry + 2, little),
        value: entry + 8,
      };
    });
  };
  const ifd0 = entries(view.getUint32(4, little));
  const orientationEntry = ifd0.find((entry) => entry.tag === TAG_ORIENTATION);
  // Orientation is a SHORT (type 3), stored in the first two bytes of the
  // value field.
  const orientation = orientationEntry ? view.getUint16(orientationEntry.value, little) : null;
  const gpsEntry = ifd0.find((entry) => entry.tag === TAG_GPS_IFD);
  const hasGps = gpsEntry
    ? entries(view.getUint32(gpsEntry.value, little)).some(
        (entry) => entry.tag === TAG_GPS_LATITUDE || entry.tag === TAG_GPS_LONGITUDE,
      )
    : false;
  return { hasExif: true, orientation, hasGps };
}
