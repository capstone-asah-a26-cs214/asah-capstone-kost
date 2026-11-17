import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { emulatorConfig, unitConfig } from "../vitest.shared";
import { EMULATOR_PROJECT_ID } from "./emulator/helpers";
import { webRoot } from "./helpers/repo-files";

// Static checks on the emulator setup (requirement 21.1) and on the split
// between unit and emulator tests (21.3, owner decision 17 November 2026).
// This file runs in `npm test` without the emulators.

const repoRoot = path.resolve(webRoot, "..");
const readJson = (file: string) => JSON.parse(readFileSync(file, "utf8"));

const firebaserc = readJson(path.join(repoRoot, ".firebaserc"));
const firebaseJson = readJson(path.join(repoRoot, "firebase.json"));
const scripts: Record<string, string> = readJson(path.join(webRoot, "package.json")).scripts;

describe("emulator project (21.1)", () => {
  it("defaults to a demo- project in .firebaserc", () => {
    expect(firebaserc.projects.default).toMatch(/^demo-/);
    expect(firebaserc.projects.default).toBe(EMULATOR_PROJECT_ID);
  });

  it("lists no project other than the demo one", () => {
    expect(Object.values(firebaserc.projects)).toEqual([EMULATOR_PROJECT_ID]);
  });

  it("configures the Auth, Firestore, and Storage emulators", () => {
    const { emulators } = firebaseJson;
    for (const name of ["auth", "firestore", "storage"]) {
      expect(Number.isInteger(emulators[name]?.port), name).toBe(true);
    }
    expect(emulators.singleProjectMode).toBe(true);
  });

  it("keeps the emulator ports clear of the kost-web dev port", () => {
    const ports = ["auth", "firestore", "storage"].map((name) => firebaseJson.emulators[name].port);
    expect(new Set(ports).size).toBe(ports.length);
    expect(ports).not.toContain(3000);
    expect(scripts.dev).not.toMatch(/--port\s+8080\b/);
  });

  it("points to rules files that exist in the repo", () => {
    expect(firebaseJson.firestore.rules).toBe("firestore.rules");
    expect(firebaseJson.storage.rules).toBe("storage.rules");
    expect(existsSync(path.join(repoRoot, "firestore.rules"))).toBe(true);
    expect(existsSync(path.join(repoRoot, "storage.rules"))).toBe(true);
  });
});

describe("test commands (21.3)", () => {
  it("runs only unit tests in npm test", () => {
    expect(scripts.test).toBe("vitest run");
  });

  it("starts the three emulators for the demo project in test:emulator", () => {
    expect(scripts["test:emulator"]).toMatch(/^firebase emulators:exec /);
    expect(scripts["test:emulator"]).toContain("--only auth,firestore,storage");
    expect(scripts["test:emulator"]).toContain(`--project ${EMULATOR_PROJECT_ID}`);
    expect(scripts["test:emulator"]).toContain('"vitest run --config vitest.emulator.config.mts"');
  });

  it("runs unit tests, then emulator tests, and stops at the first failure in test:all", () => {
    expect(scripts["test:all"]).toBe("npm test && npm run test:emulator");
  });
});

describe("unit and emulator tests are collected separately", () => {
  it("excludes tests/emulator from the unit config", () => {
    expect(unitConfig.test?.include).toEqual(["tests/**/*.test.ts"]);
    expect(unitConfig.test?.exclude).toContain("tests/emulator/**");
  });

  it("collects only tests/emulator in the emulator config, with the guard first", () => {
    expect(emulatorConfig.test?.include).toEqual(["tests/emulator/**/*.test.ts"]);
    expect(emulatorConfig.test?.exclude).not.toContain("tests/emulator/**");
    expect(emulatorConfig.test?.setupFiles).toEqual(["tests/emulator/setup.ts"]);
  });

  it("runs emulator test files one at a time, since they share and clear the emulators", () => {
    expect(emulatorConfig.test?.fileParallelism).toBe(false);
  });

  it("shares the module aliases between both configs", () => {
    expect(emulatorConfig.resolve).toBe(unitConfig.resolve);
  });

  it("builds each config file from its shared settings", () => {
    const source = (file: string) => readFileSync(path.join(webRoot, file), "utf8");
    expect(source("vitest.config.mts")).toMatch(/export default defineConfig\(unitConfig\);/);
    expect(source("vitest.emulator.config.mts")).toMatch(
      /export default defineConfig\(emulatorConfig\);/,
    );
  });
});
