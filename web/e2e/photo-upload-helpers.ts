import { randomUUID } from "node:crypto";

// Helpers of e2e/rooms-photos.spec.ts (room-management task 13): copies of
// two server values, and a multipart body of our own with the same form
// fields as the upload form.

// The message of the 503 answer of the upload route when the result is not
// known (project-foundation T53). A copy, because lib/server/photo-store.ts
// is server-only; tests/photo-upload-messages.test.ts fails when the two
// differ.
export const PHOTO_UPLOAD_UNCERTAIN_MESSAGE_COPY =
  "Layanan data sedang terganggu, jadi belum bisa dipastikan apakah foto ini sudah tersimpan. " +
  "Muat ulang daftar foto kamar ini dulu, lalu unggah ulang hanya bila foto itu belum ada, supaya tidak tercantum dua kali.";

// The upload limit of one photo (project-foundation 11.3). A copy for the
// same reason, checked by the same test.
export const MAX_PHOTO_BYTES_COPY = 5 * 1024 * 1024;

// A multipart body with one file and an alt text, as the form sends them.
export function multipartBody(file: { data: Buffer; filename: string; contentType: string }, altText: string) {
  const boundary = `----kost-e2e-${randomUUID()}`;
  const body = Buffer.concat([
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${file.filename}"\r\nContent-Type: ${file.contentType}\r\n\r\n`,
    ),
    file.data,
    Buffer.from(`\r\n--${boundary}\r\nContent-Disposition: form-data; name="alt_text"\r\n\r\n${altText}\r\n--${boundary}--\r\n`),
  ]);
  return { body, contentType: `multipart/form-data; boundary=${boundary}` };
}

// A 1 x 1 GIF: a real image, in a format the route refuses (415).
export const TINY_GIF = Buffer.from("R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==", "base64");
