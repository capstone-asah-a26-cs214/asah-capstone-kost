import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listFiles, webRoot } from "./helpers/repo-files";

// Task 18: rules about the room page that can be read from the source.
// Vitest cannot render async Server Components (design.md, "Testing
// Strategy"), so the rendered page is checked on the standalone build
// (docs/testing/project-foundation.md, task 18) and with Playwright (task 20).

const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");
const ROOM_PAGE_DIR = path.join("app", "(public)", "kamar", "[code]");
const sourceFiles = () =>
  ["app", "lib"].flatMap((dir) => listFiles(dir)).filter((file) => /\.(ts|tsx)$/.test(file));

describe("no cache across requests (17.4, 17.5)", () => {
  it("has no 'use cache' directive anywhere in app/ or lib/", () => {
    // A directive is a statement on a line of its own; mentions in comments
    // do not count.
    const DIRECTIVE = /^\s*["']use cache(?::[^"']*)?["'];?\s*$/m;
    expect(DIRECTIVE.test('  "use cache";')).toBe(true);
    expect(DIRECTIVE.test("'use cache: remote'")).toBe(true);
    expect(DIRECTIVE.test("// this is not 'use cache'.")).toBe(false);
    const using = sourceFiles().filter((file) => DIRECTIVE.test(read(file)));
    expect(using).toEqual([]);
  });

  it("turns on cacheComponents in next.config.ts", () => {
    expect(read("next.config.ts")).toMatch(/cacheComponents:\s*true/);
  });

  it("reads the room inside a Suspense boundary with a loading view", () => {
    const page = read(path.join(ROOM_PAGE_DIR, "page.tsx"));
    expect(page).toMatch(/<Suspense fallback=\{<RoomLoading \/>\}>\s*<RoomDetail params=\{params\} \/>/);
    expect(page).toContain("Memuat data kamar");
  });
});

describe("one Firestore read per request (18.7)", () => {
  it("loads the room only through the request-scoped cached loader", () => {
    const loader = read(path.join("lib", "server", "room-page.ts"));
    expect(loader).toMatch(/import \{ cache \} from "react"/);
    expect(loader).toMatch(/export const loadPublicRoom = cache\(/);
    expect(loader).toMatch(/await connection\(\)/);

    const page = read(path.join(ROOM_PAGE_DIR, "page.tsx"));
    expect(page).not.toMatch(/getPublicRoom|listPublicRooms|getDb/);
    expect(page).toMatch(/loadPublicRoom\(/);
  });
});

describe("the photo route never loads the image library", () => {
  it("does not import sharp or lib/server/photos", () => {
    const route = read(path.join("app", "foto", "[...path]", "route.ts"));
    expect(route).not.toMatch(/["']sharp["']|@\/lib\/server\/photos["']/);
    expect(read(path.join("lib", "server", "photo-files.ts"))).not.toMatch(/["']sharp["']/);
  });
});
