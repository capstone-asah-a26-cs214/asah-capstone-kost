import { describe, expect, it } from "vitest";
import { adminActionOptions } from "@/lib/server/admin-action";
import {
  hasUseServer,
  isAllowedUseServerFile,
  MAY_REDIRECT_FROM_HANDLER,
  panelActionDeclarations,
  panelActionFiles,
  panelExports,
  SIGN_IN_ACTIONS_FILE,
  webCodeFiles,
} from "./helpers/panel-actions";

// Task 30, the static half of the guard (9.1, 9.2, 9.11, 9.17). The calls in
// four session states are in tests/emulator/panel-actions.test.ts.
// - 'use server' is only in the panel's actions.ts files and in the sign-in
//   action file.
// - Every export of a panel actions.ts was made by adminAction().
// - Only signOut redirects from its handler (owner, 20 November 2026).
// - Only signOut in (panel)/actions.ts uses the sign-out option.

const exports = await panelExports();

describe("where 'use server' may be (9.2)", () => {
  it("finds the files it scans and the panel's actions.ts", () => {
    const files = webCodeFiles();
    expect(files).toContain("lib/server/admin-action.ts");
    expect(files).toContain(SIGN_IN_ACTIONS_FILE);
    expect(files.some((file) => file.startsWith("tests/"))).toBe(false);
    expect(panelActionFiles()).toContain("app/pengelola/(panel)/actions.ts");
  });

  it("is only in the panel's actions.ts files and in the sign-in action file", () => {
    const outside = webCodeFiles().filter((file) => hasUseServer(file) && !isAllowedUseServerFile(file));
    expect(outside).toEqual([]);
  });

  it("is at the top of every panel actions.ts", () => {
    for (const file of [...panelActionFiles(), SIGN_IN_ACTIONS_FILE]) {
      expect(hasUseServer(file), file).toBe(true);
    }
  });
});

describe("every panel export is made by adminAction() (9.1, 9.11)", () => {
  it("has at least one export to check", () => {
    expect(exports.length).toBeGreaterThan(0);
  });

  it.each(exports.map((entry) => [`${entry.file} ${entry.name}`, entry] as const))(
    "%s was made by adminAction()",
    (_label, entry) => {
      expect(adminActionOptions(entry.value), `${entry.file}: ${entry.name}`).toBeDefined();
    },
  );
});

describe("only signOut redirects from its handler (9.11, 9.18, T28)", () => {
  const declarations = panelActionDeclarations();
  const key = (entry: { file: string; name: string }) => `${entry.file}#${entry.name}`;

  it("reads every export as `export const NAME = adminAction(...)`", () => {
    expect(declarations.filter((entry) => entry.problem).map((entry) => `${key(entry)}: ${entry.problem}`)).toEqual([]);
  });

  it("reads the same exports the files give when loaded", () => {
    expect(declarations.map(key).sort()).toEqual(exports.map(key).sort());
  });

  it("finds a redirect only in signOut", () => {
    expect(declarations.filter((entry) => entry.redirects).map(key)).toEqual(MAY_REDIRECT_FROM_HANDLER);
  });
});

describe("only the sign-out action uses the sign-out option (9.11, 9.17, T25)", () => {
  it("is set on signOut in (panel)/actions.ts and on nothing else", () => {
    const withOption = exports
      .filter((entry) => adminActionOptions(entry.value)?.signOutWhenAuthUnavailable === true)
      .map((entry) => `${entry.file}#${entry.name}`);
    expect(withOption).toEqual(["app/pengelola/(panel)/actions.ts#signOut"]);
  });
});
