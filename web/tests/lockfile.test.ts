import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { webRoot } from "./helpers/repo-files";

// [turunan] (pemilik repo, 23 November 2026): an offline check of
// web/package-lock.json. npm install on Windows once dropped the optional
// entries of other platforms (@emnapi/core, @emnapi/runtime), so npm ci failed
// in the Docker build and in a fresh clone. This test reads only the two files;
// it needs no network and no node_modules. It checks names, not version ranges
// (there is no semver package), so npm ci --dry-run --ignore-scripts in an
// empty folder stays required for every lockfile change (CLAUDE.md section 2).

type Deps = Record<string, string>;
type Entry = {
  link?: boolean;
  dependencies?: Deps;
  devDependencies?: Deps;
  optionalDependencies?: Deps;
  peerDependencies?: Deps;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  engines?: Record<string, string>;
};

const readJson = <T>(file: string): T =>
  JSON.parse(readFileSync(path.join(webRoot, file), "utf8")) as T;

const manifest = readJson<Entry>("package.json");
const lock = readJson<{ lockfileVersion: number; packages: Record<string, Entry> }>(
  "package-lock.json",
);
const packages = lock.packages;

// The folder that holds the given package folder, the way Node.js walks up:
// "node_modules/a/node_modules/@s/b" -> "node_modules/a" -> "".
const parentOf = (key: string) => key.replace(/\/?node_modules\/(?:@[^/]+\/)?[^/]+$/, "");

// Finds the lockfile key a package at `from` gets when it requires `name`.
function resolve(from: string, name: string): string | undefined {
  let dir = from;
  for (;;) {
    const key = dir ? `${dir}/node_modules/${name}` : `node_modules/${name}`;
    if (key in packages) return key;
    if (!dir) return undefined;
    dir = parentOf(dir);
  }
}

// Every dependency name an entry needs installed. The root also needs its dev
// dependencies; an installed package does not. Peers marked optional are left
// out, as npm does.
function requiredNames(key: string, entry: Entry): string[] {
  const meta = entry.peerDependenciesMeta ?? {};
  return [
    ...Object.keys(entry.dependencies ?? {}),
    ...(key === "" ? Object.keys(entry.devDependencies ?? {}) : []),
    ...Object.keys(entry.optionalDependencies ?? {}),
    ...Object.keys(entry.peerDependencies ?? {}).filter((name) => !meta[name]?.optional),
  ];
}

describe("package-lock.json", () => {
  it("is a lockfile version 3", () => {
    expect(lock.lockfileVersion).toBe(3);
  });

  it("records the same root dependencies and engines as package.json", () => {
    const root = packages[""];
    for (const field of [
      "dependencies",
      "devDependencies",
      "optionalDependencies",
      "peerDependencies",
      "engines",
    ] as const) {
      expect(root[field] ?? {}, field).toEqual(manifest[field] ?? {});
    }
  });

  it("has an entry for every dependency each package needs, on every platform", () => {
    const missing: string[] = [];
    for (const [key, entry] of Object.entries(packages)) {
      if (entry.link) continue;
      for (const name of new Set(requiredNames(key, entry))) {
        if (!resolve(key, name)) missing.push(`${key || "(root)"} -> ${name}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("finds a package the way Node.js walks up the node_modules folders", () => {
    expect(parentOf("node_modules/a/node_modules/@s/b")).toBe("node_modules/a");
    expect(parentOf("node_modules/@s/b")).toBe("");
    expect(parentOf("node_modules/a")).toBe("");
  });
});
