import path from "node:path";
import { fileURLToPath } from "node:url";
import { ESLint } from "eslint";
import { beforeAll, describe, expect, it } from "vitest";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BOUNDARY_RULES = ["no-restricted-imports", "no-restricted-syntax"];
const TIMEOUT = 60_000;

let eslint: ESLint;

beforeAll(() => {
  eslint = new ESLint({ cwd: webRoot });
});

// Lints source text as if it were saved at `file` (relative to web/). The
// file does not need to exist.
async function lintAs(file: string, source: string) {
  const [result] = await eslint.lintText(source, {
    filePath: path.join(webRoot, file),
  });
  const boundaryErrors = result.messages.filter(
    (m) => m.severity === 2 && BOUNDARY_RULES.includes(m.ruleId ?? ""),
  );
  return { filePath: result.filePath, boundaryErrors };
}

async function expectRejected(file: string, source: string, messagePart: string) {
  const { filePath, boundaryErrors } = await lintAs(file, source);
  expect(boundaryErrors.length, `${file} should be rejected`).toBeGreaterThan(0);
  expect(boundaryErrors[0].message).toContain(messagePart);
  // The lint result names the offending file.
  expect(filePath).toBe(path.join(webRoot, file));
}

async function expectAllowed(file: string, source: string) {
  const { boundaryErrors } = await lintAs(file, source);
  expect(boundaryErrors, `${file} should be allowed`).toEqual([]);
}

describe("Admin SDK and Google Cloud libraries (1.5)", () => {
  const outside = [
    "app/(public)/page.tsx",
    "components/room-card.tsx",
    "lib/schemas/room.ts",
    "lib/firebase-client.ts",
    "instrumentation.ts",
    "proxy.ts",
    "next.config.ts",
    "vitest.config.mts",
  ];
  const sdkImports = [
    'import { getFirestore } from "firebase-admin/firestore";',
    'import admin from "firebase-admin";',
    'import { Storage } from "@google-cloud/storage";',
    'import { GoogleAuth } from "google-auth-library";',
    'import type { Firestore } from "firebase-admin/firestore";',
    'export { getAuth } from "firebase-admin/auth";',
    'const m = await import("firebase-admin/app");',
    'const m = require("@google-cloud/storage");',
  ];

  it.each(outside)(
    "rejects them in %s",
    async (file) => {
      await expectRejected(file, `${sdkImports[0]}\n`, "Admin SDK");
    },
    TIMEOUT,
  );

  it.each(sdkImports)(
    "rejects `%s` in a component",
    async (source) => {
      await expectRejected("components/room-card.tsx", `${source}\n`, "Admin SDK");
    },
    TIMEOUT,
  );

  it.each([
    "lib/server/firebase.ts",
    "scripts/create-admin.ts",
    "tests/rooms.test.ts",
    "e2e/catalog.spec.ts",
  ])(
    "allows them in %s",
    async (file) => {
      await expectAllowed(file, `${sdkImports[0]}\n${sdkImports[2]}\n`);
    },
    TIMEOUT,
  );

  it(
    "does not reject the browser Firebase SDK or look-alike names",
    async () => {
      await expectAllowed(
        "components/room-card.tsx",
        'import { getAuth } from "firebase/auth";\nimport x from "firebase-admin-lookalike";\n',
      );
    },
    TIMEOUT,
  );
});

describe("scripts, tests, and e2e are off limits to application code (1.12)", () => {
  const cases: Array<[string, string]> = [
    ["app/(public)/page.tsx", 'import { seed } from "@/scripts/seed-sample-room";'],
    ["components/room-card.tsx", 'import { fixture } from "@/tests/fixtures/room";'],
    ["lib/server/rooms.ts", 'import { helper } from "@/e2e/helpers";'],
    ["lib/server/rooms.ts", 'import { helper } from "../../tests/helpers";'],
    ["lib/schemas/room.ts", 'import { helper } from "../../scripts/helpers";'],
    ["instrumentation.ts", 'import { helper } from "./tests/helpers";'],
    ["proxy.ts", 'const m = await import("./e2e/helpers");'],
    ["next.config.ts", 'import { helper } from "./scripts/helpers";'],
  ];

  it.each(cases)(
    "rejects it in %s: %s",
    async (file, source) => {
      await expectRejected(file, `${source}\n`, "scripts, tests, or e2e");
    },
    TIMEOUT,
  );

  it(
    "lets tests import application code and test helpers",
    async () => {
      await expectAllowed(
        "tests/rooms.test.ts",
        'import { getConfig } from "@/lib/server/config";\nimport { fixture } from "./fixtures/room";\n',
      );
    },
    TIMEOUT,
  );
});

describe("lib/schemas does not import lib/server (1.7)", () => {
  it.each([
    'import { getConfig } from "@/lib/server/config";',
    'import { getConfig } from "../server/config";',
    'import type { Config } from "@/lib/server/config";',
  ])(
    "rejects `%s`",
    async (source) => {
      await expectRejected("lib/schemas/room.ts", `${source}\n`, "lib/schemas");
    },
    TIMEOUT,
  );

  it(
    "allows lib/server to import lib/schemas",
    async () => {
      await expectAllowed(
        "lib/server/rooms.ts",
        'import { roomSchema } from "@/lib/schemas/room";\n',
      );
    },
    TIMEOUT,
  );

  it(
    "allows a page to import lib/server",
    async () => {
      await expectAllowed(
        "app/(public)/page.tsx",
        'import { listPublicRooms } from "@/lib/server/rooms";\n',
      );
    },
    TIMEOUT,
  );
});

describe("lib/firebase-client is only for the login form (1.8)", () => {
  const cases: Array<[string, string]> = [
    ["app/pengelola/masuk/page.tsx", 'import { signIn } from "@/lib/firebase-client";'],
    ["components/room-card.tsx", 'import { signIn } from "@/lib/firebase-client";'],
    ["components/room-card.tsx", 'import { signIn } from "../lib/firebase-client";'],
    ["lib/server/auth.ts", 'import { signIn } from "../firebase-client";'],
    ["lib/schemas/room.ts", 'import { signIn } from "@/lib/firebase-client";'],
  ];

  it.each(cases)(
    "rejects it in %s: %s",
    async (file, source) => {
      await expectRejected(file, `${source}\n`, "login form");
    },
    TIMEOUT,
  );

  it.each(["components/login-form.tsx", "components/pengelola/login-form.tsx"])(
    "allows it in %s",
    async (file) => {
      await expectAllowed(file, 'import { signIn } from "@/lib/firebase-client";\n');
    },
    TIMEOUT,
  );
});
