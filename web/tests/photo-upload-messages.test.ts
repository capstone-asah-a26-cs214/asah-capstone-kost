import { describe, expect, it } from "vitest";
import { MAX_PHOTO_BYTES_COPY, PHOTO_UPLOAD_UNCERTAIN_MESSAGE_COPY } from "../e2e/photo-upload-helpers";
import { PHOTO_UPLOAD_UNCERTAIN_MESSAGE } from "@/lib/server/photo-store";
import { MAX_PHOTO_BYTES } from "@/lib/server/photos";

// room-management task 13: the photo e2e test keeps copies of two server
// values, since Playwright cannot load server-only modules. The copies must
// stay the same as the originals.

describe("the copies in e2e/photo-upload-helpers.ts", () => {
  it("match the 503 message of T53 and the 5 MB limit", () => {
    expect(PHOTO_UPLOAD_UNCERTAIN_MESSAGE_COPY).toBe(PHOTO_UPLOAD_UNCERTAIN_MESSAGE);
    expect(MAX_PHOTO_BYTES_COPY).toBe(MAX_PHOTO_BYTES);
  });
});
