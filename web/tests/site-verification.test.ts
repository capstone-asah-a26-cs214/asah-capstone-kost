import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { webCodeFiles } from "./helpers/panel-actions";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// catalog-reach R8.2, R8.3 (CR11): the Search Console tag comes from
// GOOGLE_SITE_VERIFICATION, read at request time, on the home page only, and
// is left out when the variable is empty. The value check itself is in
// tests/config.test.ts (R8.4); the absence of the tag on a running server is
// in e2e/catalog-reach.spec.ts.

const source = (file: string) => stripComments(readFileSync(path.join(webRoot, file), "utf8"));

describe("the google-site-verification tag (R8.2, R8.3)", () => {
  it("is set by the home page's generateMetadata from the config at request time, only with a token", () => {
    expect(source("app/(public)/page.tsx")).toMatch(
      /export async function generateMetadata\(\): Promise<Metadata> \{\s*await connection\(\);\s*const token = getConfig\(\)\.googleSiteVerification;\s*return token === null \? \{\} : \{ verification: \{ google: token \} \};\s*\}/,
    );
  });

  it("is set nowhere else in the app", () => {
    const users = webCodeFiles().filter((file) => {
      const text = source(file);
      return /verification:\s*\{\s*google/.test(text) || text.includes("google-site-verification");
    });
    expect(users).toEqual(["app/(public)/page.tsx"]);
  });
});
