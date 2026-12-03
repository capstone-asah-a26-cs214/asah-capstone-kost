import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { listFiles, webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// Task 57 (requirement 2.12): the chat limits, the photo limits, and the
// number of rooms under "Paling banyak ditanyakan" are constants in the code,
// not environment variables. Each is read twice: from its source text, where
// it must be a plain number, and from the loaded module, where it must have
// the same value.
//
// The modules are the real ones, but the two SDKs below them are replaced:
// lib/server/firebase.ts loads firebase-admin (about 0.9 s on its own on the
// PC, and six times that while the other test files load at the same time,
// which once went past the 5 s test timeout), and lib/server/photos.ts loads
// the native sharp. Reading a constant needs neither; the stand-ins throw if
// anything calls them.
const notLoaded = (name: string) => () => {
  throw new Error(`${name} is not loaded in limits-constants.test.ts`);
};
vi.mock("../lib/server/firebase", () => ({
  getAdminApp: notLoaded("getAdminApp"),
  getDb: notLoaded("getDb"),
  getAdminAuth: notLoaded("getAdminAuth"),
  getAdminStorage: notLoaded("getAdminStorage"),
  serverTimestamp: notLoaded("serverTimestamp"),
  increment: notLoaded("increment"),
  Timestamp: class {},
}));
vi.mock("sharp", () => ({ default: notLoaded("sharp") }));

// Static import paths, so Vite can resolve them and the mocks above apply.
const MODULES: Record<string, () => Promise<Record<string, unknown>>> = {
  "lib/server/chat-quota.ts": () => import("../lib/server/chat-quota"),
  "lib/schemas/chat.ts": () => import("../lib/schemas/chat"),
  "lib/server/chat-request.ts": () => import("../lib/server/chat-request"),
  "lib/server/photos.ts": () => import("../lib/server/photos"),
  "lib/schemas/photo.ts": () => import("../lib/schemas/photo"),
  "lib/server/whatsapp-clicks.ts": () => import("../lib/server/whatsapp-clicks"),
};

const LIMITS = [
  { file: "lib/server/chat-quota.ts", name: "CHAT_VISITOR_DAILY_LIMIT", value: 100 },
  { file: "lib/server/chat-quota.ts", name: "CHAT_DAILY_LIMIT", value: 2000 },
  { file: "lib/schemas/chat.ts", name: "MAX_CHAT_MESSAGE_LENGTH", value: 500 },
  { file: "lib/schemas/chat.ts", name: "MAX_CHAT_HISTORY", value: 6 },
  { file: "lib/schemas/chat.ts", name: "MAX_CHAT_CONTENT_LENGTH", value: 500 },
  { file: "lib/server/chat-request.ts", name: "MAX_CHAT_BODY_BYTES", value: 64 * 1024 },
  { file: "lib/server/photos.ts", name: "MAX_PHOTO_BYTES", value: 5 * 1024 * 1024 },
  { file: "lib/schemas/photo.ts", name: "MAX_PHOTOS_PER_ROOM", value: 8 },
  { file: "lib/server/whatsapp-clicks.ts", name: "MOST_ASKED_LIMIT", value: 3 },
] as const;

const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");

// The value of `export const NAME = <number>;` when the right-hand side is
// only number literals joined by *, or null.
function literalValue(source: string, name: string): number | null {
  const match = new RegExp(`^export const ${name} = ([0-9_ *]+);\\s*$`, "m").exec(stripComments(source));
  if (!match) return null;
  return match[1]
    .split("*")
    .map((part) => Number(part.trim().replace(/_/g, "")))
    .reduce((product, factor) => product * factor, 1);
}

const READS_ENV = /\bprocess\.env\b|\bimport\.meta\.env\b/;

describe("limits are constants in the code (2.12)", () => {
  it("recognises a literal and refuses anything else", () => {
    expect(literalValue("export const A = 64 * 1024;\n", "A")).toBe(65536);
    expect(literalValue("export const A = 1_000;\n", "A")).toBe(1000);
    expect(literalValue('export const A = Number(process.env.A ?? "3");\n', "A")).toBeNull();
    expect(literalValue("export const A = B * 2;\n", "A")).toBeNull();
    expect(READS_ENV.test("const a = process.env.A;")).toBe(true);
    expect(READS_ENV.test("// process.env is not read here")).toBe(true);
    expect(READS_ENV.test(stripComments("// process.env is not read here"))).toBe(false);
  });

  it.each(LIMITS)("$name in $file is the number $value in the source", ({ file, name, value }) => {
    expect(literalValue(read(file), name)).toBe(value);
  });

  it.each(LIMITS)("$name has the same value when its module is loaded", async ({ file, name, value }) => {
    const loaded = await MODULES[file]();
    expect(loaded[name]).toBe(value);
  });

  it("loads every module of the list, and only those", () => {
    expect(Object.keys(MODULES).sort()).toEqual([...new Set(LIMITS.map((limit) => limit.file))].sort());
  });

  it("their modules read no environment variable", () => {
    const files = [...new Set(LIMITS.map((limit) => limit.file))];
    expect(files.filter((file) => READS_ENV.test(stripComments(read(file))))).toEqual([]);
  });

  it("no configuration names a limit", () => {
    const LIMIT_NAME = /LIMIT|MAX_|QUOTA|MOST_ASKED|PHOTO/;
    const names = [
      ...[...readFileSync(path.join(webRoot, ".env.example"), "utf8").matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1]),
      ...[...stripComments(read("lib/server/config.ts")).matchAll(/"([A-Z][A-Z0-9_]+)"/g)].map((m) => m[1]),
      ...[...read("Dockerfile").matchAll(/(?:^|\s)([A-Z][A-Z0-9_]*)=/gm)].map((m) => m[1]),
    ];
    expect(names).toEqual(expect.arrayContaining(["PUBLIC_BASE_URL", "ML_TIMEOUT_SECONDS"]));
    expect(names.filter((name) => LIMIT_NAME.test(name))).toEqual([]);
    // Nor does any code read such a name from the environment.
    const reads = listFiles(".")
      .filter((file) => /\.(ts|tsx|mts|mjs|js)$/.test(file) && !file.startsWith("tests/"))
      .flatMap((file) => [...stripComments(read(file)).matchAll(/process\.env\.([A-Z][A-Z0-9_]*)/g)].map((m) => m[1]));
    expect(reads.filter((name) => LIMIT_NAME.test(name))).toEqual([]);
  });
});
