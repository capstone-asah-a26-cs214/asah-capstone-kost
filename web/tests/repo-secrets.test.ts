import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listFiles, webRoot } from "./helpers/repo-files";
import { MADE_UP, scanFileName, scanText } from "./helpers/secret-scan";
import { joined, stripComments } from "./helpers/source-text";

// Task 57 (requirement 2.9): the repo and the list of variables hold no
// service account key file, secret key, shared token, or Secret Manager
// reference. The build output and the pages of kost-web are scanned by
// e2e/secrets-and-logs.spec.ts, and the files that go into the kost-ml image
// by ml/tests/test_image_secrets.py.
//
// A finding is a file and a kind, never the text found (tests/helpers/
// secret-scan.ts), so a failure here cannot print a secret.

const repoRoot = path.resolve(webRoot, "..");

// Tracked files and new files that are not ignored: what a commit could hold.
const repoFiles = () =>
  execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: repoRoot, encoding: "utf8" })
    .split("\n")
    .filter((file) => file !== "" && existsSync(path.join(repoRoot, file)));

describe("the scanner (2.8, 2.9)", () => {
  it("finds each made-up value as its kind", () => {
    expect(scanText("a", MADE_UP.pem)).toEqual([{ file: "a", kind: "pem-private-key" }]);
    expect(scanText("a", JSON.stringify({ key: MADE_UP.pem }))).toEqual([{ file: "a", kind: "pem-private-key" }]);
    expect(scanText("a", `key=${MADE_UP.apiKey}`)).toEqual([{ file: "a", kind: "google-api-key" }]);
    expect(scanText("a", `Bearer ${MADE_UP.oauthToken}`)).toEqual([{ file: "a", kind: "oauth-token" }]);
    expect(scanText("a", MADE_UP.clientSecret)).toEqual([{ file: "a", kind: "oauth-client-secret" }]);
    expect(scanText("a", MADE_UP.serviceAccount)).toEqual([{ file: "a", kind: "service-account-json" }]);
    expect(scanText("a", MADE_UP.secretManager)).toEqual([{ file: "a", kind: "secret-manager" }]);
    expect(scanText("a", `gcloud run deploy ${joined("--set-", "secrets")}=A=b:1`)).toEqual([{ file: "a", kind: "secret-manager" }]);
  });

  it("leaves ordinary text alone", () => {
    const formatOnly = `const header = "${"-----"}BEGIN ${joined("PRIVATE", " KEY")}${"-----"}";`;
    expect(scanText("a", formatOnly)).toEqual([]);
    expect(scanText("a", "FIREBASE_WEB_API_KEY=\nconst token = await idToken();\n")).toEqual([]);
    expect(scanText("a", "Tanpa Secret Manager, tanpa kunci rahasia.")).toEqual([]);
  });

  it("reports the file and the kind only", () => {
    const [finding] = scanText("berkas.ts", `const k = "${MADE_UP.apiKey}";`);
    expect(Object.keys(finding).sort()).toEqual(["file", "kind"]);
    expect(JSON.stringify(finding)).not.toContain(MADE_UP.apiKey);
  });

  it("knows the key file names", () => {
    for (const name of [
      "kunci.pem",
      "ml/app/kunci.key",
      "kost-web-key.json",
      `${joined("service", "-account")}-kost.json`,
      `${joined("credent", "ials")}.json`,
      `web/${joined("application_default_", "credentials")}.json`,
    ]) {
      expect(scanFileName(name)).toEqual([{ file: name, kind: "key-file-name" }]);
    }
    expect(scanFileName("web/package.json")).toEqual([]);
    expect(scanFileName("docs/openapi.json")).toEqual([]);
  });
});

describe("the repo (2.9)", () => {
  it("reads the files of the whole repo", () => {
    const files = repoFiles();
    expect(files.length).toBeGreaterThan(100);
    expect(files).toEqual(
      expect.arrayContaining(["web/lib/server/config.ts", "ml/app/config.py", "docs/api-contract.md", ".gitattributes"]),
    );
    expect(files.some((file) => file.includes("node_modules/") || file.startsWith("ml/.venv/"))).toBe(false);
  });

  it("holds no key, token, credential, or Secret Manager reference", { timeout: 30_000 }, () => {
    const findings = repoFiles().flatMap((file) => scanText(file, readFileSync(path.join(repoRoot, file), "latin1")));
    expect(findings).toEqual([]);
  });

  it("holds no file named like a key", () => {
    expect(repoFiles().flatMap((file) => scanFileName(file))).toEqual([]);
  });
});

describe("the list of variables names no secret (2.9)", () => {
  const SECRET_NAME = new RegExp(["TOK" + "EN", "SEC" + "RET", "PASS" + "WORD", "API" + "_KEY"].join("|"));
  // The one key the design allows: a public identifier, not a secret.
  const ALLOWED = new Set(["FIREBASE_WEB_API_KEY"]);
  const ENV_NAME = /^[A-Z][A-Z0-9_]+$/;

  const envExampleNames = (file: string) =>
    [...readFileSync(path.join(repoRoot, file), "utf8").matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1]);
  const dockerfileNames = (file: string) =>
    readFileSync(path.join(repoRoot, file), "utf8")
      .split(/\r?\n/)
      .filter((line) => !line.trim().startsWith("#"))
      .flatMap((line) => [...line.matchAll(/(?:^|\s)(?:ARG\s+|ENV\s+)?([A-Z][A-Z0-9_]*)=/g)].map((match) => match[1]));
  // Every name read with process.env, and every quoted UPPER_CASE string of
  // the config module, which reads the environment through a helper.
  const webCodeNames = () => {
    const names: string[] = [];
    for (const file of listFiles(".").filter((name) => /\.(ts|tsx|mts|mjs|js)$/.test(name))) {
      const code = stripComments(readFileSync(path.join(webRoot, file), "utf8"));
      for (const match of code.matchAll(/process\.env(?:\.([A-Z][A-Z0-9_]*)|\[\s*["']([A-Z][A-Z0-9_]*)["']\s*\])/g)) {
        names.push(match[1] ?? match[2]);
      }
    }
    const config = stripComments(readFileSync(path.join(webRoot, "lib/server/config.ts"), "utf8"));
    names.push(...[...config.matchAll(/"([A-Z][A-Z0-9_]+)"/g)].map((match) => match[1]).filter((name) => ENV_NAME.test(name)));
    return names;
  };
  const mlConfigNames = () =>
    [...readFileSync(path.join(repoRoot, "ml/app/config.py"), "utf8").matchAll(/["']([A-Z][A-Z0-9_]+)["']/g)].map((match) => match[1]);

  it("reads the known names", () => {
    expect(envExampleNames("web/.env.example")).toEqual(expect.arrayContaining(["FIREBASE_WEB_API_KEY", "ML_BASE_URL"]));
    expect(envExampleNames("ml/.env.example")).toEqual(expect.arrayContaining(["GEMINI_MODEL"]));
    expect(webCodeNames()).toEqual(expect.arrayContaining(["FIREBASE_WEB_API_KEY", "K_SERVICE", "FIRESTORE_EMULATOR_HOST"]));
    expect(mlConfigNames()).toEqual(expect.arrayContaining(["GEMINI_MODEL", "GEMINI_TIMEOUT_SECONDS"]));
    expect(dockerfileNames("web/Dockerfile")).toEqual(expect.arrayContaining(["NODE_ENV"]));
    expect(dockerfileNames("ml/Dockerfile")).toEqual(expect.arrayContaining(["PYTHONUNBUFFERED", "PORT"]));
  });

  it("has no name of a secret, token, or password", () => {
    const names = [
      ...envExampleNames("web/.env.example"),
      ...envExampleNames("ml/.env.example"),
      ...webCodeNames(),
      ...mlConfigNames(),
      ...dockerfileNames("web/Dockerfile"),
      ...dockerfileNames("ml/Dockerfile"),
    ];
    expect([...new Set(names.filter((name) => SECRET_NAME.test(name) && !ALLOWED.has(name)))].sort()).toEqual([]);
  });
});
