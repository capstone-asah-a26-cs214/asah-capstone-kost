import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listFiles, webRoot } from "./helpers/repo-files";
import { escapeRegExp, joined, moduleSpecifiers, stripComments } from "./helpers/source-text";

// Task 55: static checks across the two services (requirements 1.9, 1.10,
// 5.5, 5.6, 10.8, 15.11, 17.4). kost-ml's side is in ml/tests/test_boundaries.py.
//
// Every check reads the real source files, asserts that the list it reads is
// not empty and holds files known to be there, and is tried against made-up
// examples. Names that a check looks for are built from pieces (joined), so
// this file does not match its own scan. Each check also has a negative
// trial in docs/testing/project-foundation.md, task 55: a violation planted
// in a copy of a real source file makes it fail.

const repoRoot = path.resolve(webRoot, "..");
const CODE = /\.(ts|tsx|mts|cts|js|mjs|cjs|jsx)$/;
const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");

// The application: what ends up in the kost-web build.
const applicationFiles = () =>
  ["app", "components", "lib"]
    .flatMap((dir) => listFiles(dir))
    .concat(["instrumentation.ts", "proxy.ts", "next.config.ts"].filter((file) => existsSync(path.join(webRoot, file))))
    .filter((file) => CODE.test(file));

// Application, scripts, tests, e2e, and configuration files: every code file
// in web outside node_modules and .next.
const allWebCode = () => listFiles(".").filter((file) => CODE.test(file));

const packageJson = () =>
  JSON.parse(read("package.json")) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };
const directDependencies = () => Object.keys({ ...packageJson().dependencies, ...packageJson().devDependencies });
const lockedPackages = () =>
  Object.keys((JSON.parse(read("package-lock.json")) as { packages: Record<string, unknown> }).packages)
    .filter((key) => key.startsWith("node_modules/"))
    .map((key) => key.slice(key.lastIndexOf("node_modules/") + "node_modules/".length));

describe("the file lists the checks read", () => {
  it("holds the known application, script, and test files", () => {
    const app = applicationFiles();
    expect(app.length).toBeGreaterThan(30);
    expect(app).toEqual(expect.arrayContaining(["lib/server/rooms.ts", "app/api/chat/route.ts", "proxy.ts"]));
    const all = allWebCode();
    expect(all).toEqual(expect.arrayContaining(["scripts/create-admin.ts", "tests/cross-service.test.ts", "e2e/env.ts"]));
    expect(all.some((file) => file.startsWith("node_modules/") || file.startsWith(".next/"))).toBe(false);
  });

  it("strips comments but keeps strings", () => {
    expect(stripComments('const a = "x"; // b\n/* c */ const d = "// e";')).toBe(
      'const a = "x";     \n        const d = "// e";',
    );
  });
});

describe("web does not import from ml (1.9)", () => {
  const leavesWeb = (file: string, specifier: string) => {
    if (specifier.startsWith(".")) {
      const target = path.resolve(path.dirname(path.join(webRoot, file)), specifier);
      return !target.startsWith(webRoot + path.sep);
    }
    return /^(?:@\/)?(?:\.\.\/)*ml\//.test(specifier) || specifier.startsWith("@/../");
  };

  it("recognises imports that leave web", () => {
    expect(leavesWeb("lib/server/site.ts", "../../../ml/app/version")).toBe(true);
    expect(leavesWeb("lib/server/site.ts", "../../../docs/openapi.json")).toBe(true);
    expect(leavesWeb("lib/server/site.ts", "ml/app/version")).toBe(true);
    expect(leavesWeb("lib/server/site.ts", "@/../ml/app")).toBe(true);
    expect(leavesWeb("lib/server/site.ts", "./config")).toBe(false);
    expect(leavesWeb("lib/server/site.ts", "../schemas/room")).toBe(false);
    expect(leavesWeb("lib/server/site.ts", "@/lib/server/ml-client")).toBe(false);
    expect(moduleSpecifiers('import { v } from "../../../ml/app/version";')).toEqual(["../../../ml/app/version"]);
    expect(moduleSpecifiers('export { v } from "./a"; const m = await import("./b"); require("./c"); import "./d";')).toEqual([
      "./a",
      "./b",
      "./c",
      "./d",
    ]);
  });

  it("finds no import in web whose path leaves web", () => {
    const leaving = allWebCode().flatMap((file) =>
      moduleSpecifiers(read(file))
        .filter((specifier) => leavesWeb(file, specifier))
        .map((specifier) => `${file}: ${specifier}`),
    );
    expect(leaving).toEqual([]);
  });

  it("maps the @/ alias only into web", () => {
    const tsconfig = JSON.parse(read("tsconfig.json")) as { compilerOptions: { paths: Record<string, string[]> } };
    expect(tsconfig.compilerOptions.paths).toEqual({ "@/*": ["./*"] });
  });
});

describe("no Gemini or Vertex AI call outside ml (1.10)", () => {
  const PACKAGES = [
    joined("@google", "/genai"),
    joined("@google", "/generative-ai"),
    joined("@google-cloud", "/vertexai"),
    joined("@google-cloud", "/aiplatform"),
  ];
  const HOSTS = [joined("generativelanguage", ".googleapis.com"), joined("aiplatform", ".googleapis.com")];
  const PYTHON_MODULES = [joined("vertex", "ai"), joined("google", ".genai"), joined("google", ".generativeai"), joined("google", ".cloud.aiplatform")];
  const usesPackage = (specifier: string) => PACKAGES.some((name) => specifier === name || specifier.startsWith(`${name}/`));
  const HOST = new RegExp(HOSTS.map(escapeRegExp).join("|"), "i");
  const PYTHON_IMPORT = new RegExp(
    `^\\s*(?:from|import)\\s+(?:${PYTHON_MODULES.map(escapeRegExp).join("|")})\\b`,
    "m",
  );

  // Code files of the whole repo outside ml, as git sees them: tracked files
  // and new files that are not ignored.
  const repoCodeOutsideMl = () =>
    execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { cwd: repoRoot, encoding: "utf8" })
      .split("\n")
      .filter((file) => file !== "" && !file.startsWith("ml/") && /\.(ts|tsx|mts|cts|js|mjs|cjs|jsx|py|sh)$/.test(file))
      .filter((file) => existsSync(path.join(repoRoot, file)));

  it("recognises the forms it looks for", () => {
    expect(moduleSpecifiers(`import { GoogleGenAI } from "${PACKAGES[0]}";`).some(usesPackage)).toBe(true);
    expect(moduleSpecifiers(`const v = await import("${PACKAGES[2]}/lib");`).some(usesPackage)).toBe(true);
    expect(moduleSpecifiers('import x from "@google-cloud/storage";').some(usesPackage)).toBe(false);
    expect(HOST.test(`fetch("https://${HOSTS[0]}/v1beta/models")`)).toBe(true);
    expect(HOST.test(`fetch("https://asia-southeast2-${HOSTS[1]}/v1")`)).toBe(true);
    expect(HOST.test('fetch("https://firestore.googleapis.com")')).toBe(false);
    expect(PYTHON_IMPORT.test(`import ${PYTHON_MODULES[0]}\n`)).toBe(true);
    expect(PYTHON_IMPORT.test(`from ${PYTHON_MODULES[1]} import Client\n`)).toBe(true);
    expect(PYTHON_IMPORT.test("import json\n")).toBe(false);
  });

  it("reads the code files of the repo outside ml", () => {
    const files = repoCodeOutsideMl();
    expect(files).toEqual(expect.arrayContaining(["web/lib/server/ml-client.ts", "web/scripts/create-admin.ts"]));
    expect(files.some((file) => file.startsWith("ml/"))).toBe(false);
  });

  it("finds no such import or host outside ml", () => {
    const found = repoCodeOutsideMl().filter((file) => {
      const source = readFileSync(path.join(repoRoot, file), "utf8");
      const code = file.endsWith(".py") ? source : stripComments(source);
      return moduleSpecifiers(source).some(usesPackage) || HOST.test(code) || (file.endsWith(".py") && PYTHON_IMPORT.test(source));
    });
    expect(found).toEqual([]);
  });

  it("has no such package among the web dependencies, direct or locked", () => {
    expect(directDependencies().filter((name) => PACKAGES.includes(name))).toEqual([]);
    const locked = lockedPackages();
    expect(locked).toEqual(expect.arrayContaining(["firebase-admin", "next"]));
    expect(locked.filter((name) => PACKAGES.includes(name))).toEqual([]);
  });
});

describe("the code writes only the four collections of the design (5.5, 5.6)", () => {
  const COLLECTIONS: Record<string, string> = {
    ROOMS_COLLECTION: "rooms",
    // business-indicators (owner decision 1 Dec 2026): transactional room status history & daily visits.
    ROOM_STATUS_EVENTS_COLLECTION: "roomStatusEvents",
    WHATSAPP_CLICK_DAYS_COLLECTION: "whatsappClickDays",
    VISIT_DAYS_COLLECTION: "visitDays",
    CHAT_QUOTA_DAYS_COLLECTION: "chatQuotaDays",
    CHAT_VISITOR_QUOTAS_COLLECTION: "chatVisitorQuotas",
    // model-service-chatbot (owner decision 1 Dec 2026): metadata-only chatbot outcome events.
    CHAT_EVENTS_COLLECTION: "chatEvents",
    // price-prediction Tahap 2 (owner decision 2 Dec 2026): manager-only siteSettings/kostProfile.
    SITE_SETTINGS_COLLECTION: "siteSettings",
    // kost-faq (owner decision 2 Dec 2026): manager-verified FAQ entries.
    FAQ_ENTRIES_COLLECTION: "faqEntries",
    // owner-insights (owner decision 8 Dec 2026): masked chatbot answers, 90-day TTL.
    CHAT_ANSWERS_COLLECTION: "chatAnswers",
    // maintenance-log (owner decision 8 Dec 2026): manager-only room maintenance notes.
    MAINTENANCE_LOGS_COLLECTION: "maintenanceLogs",
  };
  const COLLECTION_CALL = /\.(?:collection|collectionGroup)\s*\(\s*([^)]*?)\s*\)/g;
  // A document path written as a string, such as db.doc("rooms/A").
  const DOC_PATH = /\.doc\s*\(\s*(["'`])[^"'`]*\/[^"'`]*\1/;
  const files = () => [...applicationFiles(), ...listFiles("scripts").filter((file) => CODE.test(file))];
  const collectionArguments = (source: string) => [...stripComments(source).matchAll(COLLECTION_CALL)].map((match) => match[1]);

  it("recognises collection calls and document paths", () => {
    expect(collectionArguments("getDb().collection(ROOMS_COLLECTION).doc(code)")).toEqual(["ROOMS_COLLECTION"]);
    expect(collectionArguments('db.collection("visitors").add({})')).toEqual(['"visitors"']);
    expect(collectionArguments("db.collectionGroup( name )")).toEqual(["name"]);
    expect(collectionArguments("// db.collection(\"old\")")).toEqual([]);
    expect(DOC_PATH.test('db.doc("rooms/A-01")')).toBe(true);
    expect(DOC_PATH.test("ref.doc(code)")).toBe(false);
  });

  it("defines the four collection names once each, with the names of the design", () => {
    const definitions: Record<string, string[]> = {};
    for (const file of applicationFiles()) {
      for (const match of read(file).matchAll(/export const (\w+_COLLECTION) = "([^"]*)";/g)) {
        (definitions[match[1]] ??= []).push(match[2]);
      }
    }
    expect(definitions).toEqual(Object.fromEntries(Object.entries(COLLECTIONS).map(([name, value]) => [name, [value]])));
  });

  it("passes only those constants to .collection(), and uses all four", () => {
    const used = new Set<string>();
    const others: string[] = [];
    for (const file of files()) {
      for (const argument of collectionArguments(read(file))) {
        if (argument in COLLECTIONS) used.add(argument);
        else others.push(`${file}: ${argument}`);
      }
    }
    expect(others).toEqual([]);
    expect([...used].sort()).toEqual(Object.keys(COLLECTIONS).sort());
  });

  it("never names a document by a path string", () => {
    expect(files().filter((file) => DOC_PATH.test(stripComments(read(file))))).toEqual([]);
  });
});

describe("no page, action, or route makes an account or sets the admin claim (10.8)", () => {
  const ACCOUNT_CALLS = new RegExp(
    [
      joined("create", "User"),
      joined("setCustom", "UserClaims"),
      joined("import", "Users"),
      joined("custom", "Claims"),
      joined("accounts", ":signUp"),
    ]
      .map((name) => `\\b${escapeRegExp(name)}\\b`)
      .join("|"),
  );

  it("recognises the calls, as the create-admin script shows", () => {
    expect(ACCOUNT_CALLS.test(stripComments(read("scripts/create-admin.ts")))).toBe(true);
    expect(ACCOUNT_CALLS.test("await auth.getUser(uid);")).toBe(false);
  });

  it("finds none in the application", () => {
    expect(applicationFiles().filter((file) => ACCOUNT_CALLS.test(stripComments(read(file))))).toEqual([]);
  });
});

describe("no endpoint sends a WhatsApp message (15.11)", () => {
  const HOSTS = new RegExp(
    [joined("graph", ".facebook.com"), joined("graph", ".whatsapp.com"), joined("api", ".whatsapp.com"), joined("whatsapp", ".net")]
      .map(escapeRegExp)
      .join("|"),
    "i",
  );
  const PACKAGES = ["twilio", joined("whatsapp", "-web.js"), joined("@whiskeysockets", "/baileys"), joined("venom", "-bot")];

  it("recognises the hosts", () => {
    expect(HOSTS.test(`fetch("https://${joined("graph", ".facebook.com")}/v20.0/1/messages")`)).toBe(true);
    expect(HOSTS.test('const link = "https://wa.me/62000";')).toBe(false);
  });

  it("finds no messaging host in the application", () => {
    const files = applicationFiles();
    expect(files).toEqual(expect.arrayContaining(["app/api/whatsapp-clicks/route.ts"]));
    expect(files.filter((file) => HOSTS.test(stripComments(read(file))))).toEqual([]);
  });

  it("has no messaging package among the dependencies, direct or locked", () => {
    expect(directDependencies().filter((name) => PACKAGES.includes(name))).toEqual([]);
    expect(lockedPackages().filter((name) => PACKAGES.includes(name))).toEqual([]);
  });
});

describe("no cache across requests for room data (17.4)", () => {
  const DIRECTIVE = new RegExp(`^\\s*(["'])${escapeRegExp(joined("use ", "cache"))}(?::\\s*[\\w-]+)?\\1`, "m");
  const CACHE_APIS = new RegExp(
    [joined("unstable", "_cache"), joined("cache", "Life"), joined("cache", "Tag")].map((name) => `\\b${name}\\b`).join("|"),
  );

  it("recognises the directive and the cache functions", () => {
    expect(DIRECTIVE.test(`export async function getRoom() {\n  "${joined("use ", "cache")}";\n}`)).toBe(true);
    expect(DIRECTIVE.test(`  '${joined("use ", "cache")}: remote'\n`)).toBe(true);
    expect(DIRECTIVE.test('"use server";\n')).toBe(false);
    expect(CACHE_APIS.test(`import { ${joined("unstable", "_cache")} } from "next/cache";`)).toBe(true);
    expect(CACHE_APIS.test('import { cache } from "react";')).toBe(false);
  });

  it("sees the two comments that name the directive, and drops them", () => {
    const mention = joined("'use ", "cache'");
    for (const file of ["lib/server/room-page.ts", "next.config.ts"]) {
      expect(read(file)).toContain(mention);
      expect(stripComments(read(file))).not.toContain(mention);
    }
  });

  it("finds neither in the application", () => {
    expect(
      applicationFiles().filter((file) => {
        const code = stripComments(read(file));
        return DIRECTIVE.test(code) || CACHE_APIS.test(code);
      }),
    ).toEqual([]);
  });
});
