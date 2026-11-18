import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  hasServerOnlyMarker,
  isAllowedAppFile,
  listFiles,
  webRoot,
} from "./helpers/repo-files";

describe("web/app holds only routes, metadata, and actions (1.2)", () => {
  it("keeps public pages under (public)/ and admin pages under pengelola/", () => {
    expect(existsSync(path.join(webRoot, "app", "(public)"))).toBe(true);
    expect(existsSync(path.join(webRoot, "app", "pengelola"))).toBe(true);
  });

  it("contains no other modules", () => {
    const files = listFiles("app");
    expect(files.length).toBeGreaterThan(0);
    expect(files.filter((file) => !isAllowedAppFile(file))).toEqual([]);
  });

  it("recognises route, metadata, and action files", () => {
    for (const file of [
      "app/layout.tsx",
      "app/globals.css",
      "app/not-found.tsx",
      "app/global-error.tsx",
      "app/opengraph-image.tsx",
      "app/robots.ts",
      "app/(public)/page.tsx",
      "app/(public)/kamar/[code]/page.tsx",
      "app/pengelola/(panel)/actions.ts",
      "app/health/route.ts",
      "app/foto/[...path]/route.ts",
    ]) {
      expect(isAllowedAppFile(file), file).toBe(true);
    }
  });

  it("flags helper modules and components placed in web/app", () => {
    for (const file of [
      "app/utils.ts",
      "app/(public)/room-card.tsx",
      "app/pengelola/(panel)/helpers.ts",
      "app/api/chat/quota.ts",
      "app/health/health.test.ts",
    ]) {
      expect(isAllowedAppFile(file), file).toBe(false);
    }
  });
});

describe("every module in web/lib/server is marked server-only (1.3)", () => {
  it("finds the marker in each module", () => {
    const modules = listFiles("lib/server").filter((file) => /\.tsx?$/.test(file));
    const unmarked = modules.filter(
      (file) => !hasServerOnlyMarker(readFileSync(path.join(webRoot, file), "utf8")),
    );
    expect(unmarked).toEqual([]);
  });

  it("recognises the marker and its absence", () => {
    expect(hasServerOnlyMarker('import "server-only";\n\nexport const a = 1;\n')).toBe(true);
    expect(hasServerOnlyMarker("import 'server-only'\nexport const a = 1;\n")).toBe(true);
    expect(hasServerOnlyMarker("export const a = 1;\n")).toBe(false);
    expect(hasServerOnlyMarker('// import "server-only";\nexport const a = 1;\n')).toBe(false);
  });
});

describe("lib/server/firebase.ts is the only application module using the Admin SDK (1.6)", () => {
  const ADMIN_SDK_IMPORT =
    /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)["'](?:firebase-admin|@google-cloud\/firestore)(?:\/[^"']*)?["']/;
  const applicationFiles = () =>
    ["app", "components", "lib"]
      .flatMap((dir) => listFiles(dir))
      .concat(["instrumentation.ts", "proxy.ts", "next.config.ts"].filter((file) =>
        existsSync(path.join(webRoot, file)),
      ))
      .filter((file) => /\.(ts|tsx|mts|cts|js|mjs|cjs|jsx)$/.test(file));

  it("finds Admin SDK imports only in lib/server/firebase.ts", () => {
    const importing = applicationFiles().filter((file) =>
      ADMIN_SDK_IMPORT.test(readFileSync(path.join(webRoot, file), "utf8")),
    );
    expect(importing).toEqual(["lib/server/firebase.ts"]);
  });

  it("recognises the import forms it looks for", () => {
    expect(ADMIN_SDK_IMPORT.test('import { getAuth } from "firebase-admin/auth";')).toBe(true);
    expect(ADMIN_SDK_IMPORT.test("import admin from 'firebase-admin';")).toBe(true);
    expect(ADMIN_SDK_IMPORT.test('const m = await import("firebase-admin/app");')).toBe(true);
    expect(ADMIN_SDK_IMPORT.test('const f = require("@google-cloud/firestore");')).toBe(true);
    expect(ADMIN_SDK_IMPORT.test('import "firebase-admin";')).toBe(true);
    expect(ADMIN_SDK_IMPORT.test('import { x } from "firebase-admin-lookalike";')).toBe(false);
    expect(ADMIN_SDK_IMPORT.test('import { getAuth } from "firebase/auth";')).toBe(false);
  });
});

describe("lib/server/storage.ts is the only application module touching the bucket (1.6)", () => {
  const applicationFiles = () =>
    ["app", "components", "lib"]
      .flatMap((dir) => listFiles(dir))
      .concat(["instrumentation.ts", "proxy.ts", "next.config.ts"].filter((file) =>
        existsSync(path.join(webRoot, file)),
      ))
      .filter((file) => /\.(ts|tsx|mts|cts|js|mjs|cjs|jsx)$/.test(file));
  const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");

  it("uses getAdminStorage only in lib/server/storage.ts, besides its definition", () => {
    const using = applicationFiles().filter((file) => /\bgetAdminStorage\b/.test(read(file)));
    expect(using.sort()).toEqual(["lib/server/firebase.ts", "lib/server/storage.ts"]);
  });

  it("never imports the Cloud Storage library directly", () => {
    const STORAGE_IMPORT =
      /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)["']@google-cloud\/storage(?:\/[^"']*)?["']/;
    expect(STORAGE_IMPORT.test('import { Storage } from "@google-cloud/storage";')).toBe(true);
    const importing = applicationFiles().filter((file) => STORAGE_IMPORT.test(read(file)));
    expect(importing).toEqual([]);
  });
});
