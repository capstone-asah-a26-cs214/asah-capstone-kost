import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listFiles, webRoot } from "./helpers/repo-files";

// Task 49 (requirement 14.9): only the two chat routes import ml-client, so
// the catalogue, the manager's pages, the dashboard, and every other route
// cannot call kost-ml, and keep working while it is down. The files are
// gathered as in tests/structure.test.ts.

const applicationFiles = () =>
  ["app", "components", "lib"]
    .flatMap((dir) => listFiles(dir))
    .concat(["instrumentation.ts", "proxy.ts", "next.config.ts"].filter((file) => existsSync(path.join(webRoot, file))))
    .filter((file) => /\.(ts|tsx|mts|cts|js|mjs|cjs|jsx)$/.test(file));

// Any import of the module: by the alias, by a relative path, dynamic, or
// with require.
const ML_CLIENT_IMPORT =
  /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)["'](?:@\/lib\/server\/|(?:\.{1,2}\/)+(?:[^"']*\/)?)ml-client(?:\.[cm]?[jt]sx?)?["']/;

describe("ml-client is imported only by the chat routes (14.9)", () => {
  it("recognises the import forms it looks for", () => {
    expect(ML_CLIENT_IMPORT.test('import { askKostMl } from "@/lib/server/ml-client";')).toBe(true);
    expect(ML_CLIENT_IMPORT.test("import { warmKostMl } from './ml-client';")).toBe(true);
    expect(ML_CLIENT_IMPORT.test('import x from "../server/ml-client.ts";')).toBe(true);
    expect(ML_CLIENT_IMPORT.test('import x from "../../lib/server/ml-client";')).toBe(true);
    expect(ML_CLIENT_IMPORT.test('const m = await import("@/lib/server/ml-client");')).toBe(true);
    expect(ML_CLIENT_IMPORT.test('const m = require("./ml-client");')).toBe(true);
    expect(ML_CLIENT_IMPORT.test('import "./ml-client";')).toBe(true);
    expect(ML_CLIENT_IMPORT.test('import { x } from "./ml-client-helpers";')).toBe(false);
    expect(ML_CLIENT_IMPORT.test('import { x } from "@/lib/server/my-ml-client";')).toBe(false);
    expect(ML_CLIENT_IMPORT.test('// the ml-client module')).toBe(false);
  });

  it("finds the import only in chat routes and server price prediction", () => {
    const importing = applicationFiles()
      .filter((file) => file !== "lib/server/ml-client.ts")
      .filter((file) => ML_CLIENT_IMPORT.test(readFileSync(path.join(webRoot, file), "utf8")))
      .sort();
    expect(importing).toEqual([
      "app/api/chat/route.ts",
      "app/api/chat/warmup/route.ts",
      "lib/server/price-prediction.ts",
    ]);
  });
});
