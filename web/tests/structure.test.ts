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
