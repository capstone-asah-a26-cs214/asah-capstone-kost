import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { photoAltText } from "@/lib/room-format";
import { listFiles, webRoot } from "./helpers/repo-files";

// room-management task 4: one default alternative text for room photos
// (R7.10).

describe("photoAltText (R7.10)", () => {
  it("gives the photo's own text when it has one", () => {
    expect(photoAltText("B-01", "Kamar dengan jendela besar")).toBe("Kamar dengan jendela besar");
  });

  it("gives Foto kamar {code} for a photo without text", () => {
    expect(photoAltText("B-01", null)).toBe("Foto kamar B-01");
    expect(photoAltText("CONTOH-01", "")).toBe("Foto kamar CONTOH-01");
  });
});

describe("the default text has one source (R7.10)", () => {
  // Built from parts, so this file does not hold the text itself.
  const DEFAULT_TEXT = ["Foto", "kamar"].join(" ");

  it("is written only in lib/room-format.ts", () => {
    const files = ["app", "components", "lib"]
      .flatMap((dir) => listFiles(dir))
      .filter((file) => /\.(ts|tsx)$/.test(file));
    expect(files).toEqual(expect.arrayContaining(["lib/room-format.ts", "lib/server/room-metadata.ts"]));
    const holding = files.filter((file) => readFileSync(path.join(webRoot, file), "utf8").includes(DEFAULT_TEXT));
    expect(holding).toEqual(["lib/room-format.ts"]);
  });
});
