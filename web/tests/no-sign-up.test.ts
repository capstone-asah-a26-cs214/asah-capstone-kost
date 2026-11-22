import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listFiles, webRoot } from "./helpers/repo-files";

// admin-auth task 4 (R5.1, R5.2, design "Tanpa pendaftaran" and A9): no
// application code calls a Firebase Authentication function that makes an
// account or signs in some other way than email and password. Accounts are
// made only with `npm run create-admin` (project-foundation 10.8).
//
// The whole text is searched, comments included, so a mention is caught as
// well as a call; a failure names each file and function.

export const ACCOUNT_FUNCTIONS = [
  "createUserWithEmailAndPassword",
  "signInAnonymously",
  "signInWithPopup",
  "signInWithRedirect",
  "signInWithCredential",
  "signInWithCustomToken",
  "linkWithCredential",
  "signInWithPhoneNumber",
  "sendSignInLinkToEmail",
  "signInWithEmailLink",
] as const;

const SCANNED_DIRS = ["app", "components", "lib"];
const SOURCE = /\.(ts|tsx|js|jsx|mjs|cjs)$/;

export function findAccountFunctions(text: string): string[] {
  return ACCOUNT_FUNCTIONS.filter((name) => new RegExp(`\\b${name}\\b`).test(text));
}

describe("no sign-up in the application (R5.1, R5.2)", () => {
  const files = SCANNED_DIRS.flatMap((dir) => listFiles(dir)).filter((file) => SOURCE.test(file));

  it("scans the application code", () => {
    expect(files.length).toBeGreaterThan(20);
    expect(files).toContain("lib/sign-out-notice.ts");
  });

  it("finds no Firebase function that makes an account or signs in another way", () => {
    const found = files.flatMap((file) =>
      findAccountFunctions(readFileSync(path.join(webRoot, file), "utf8")).map((name) => `${file}: ${name}`),
    );
    expect(found).toEqual([]);
  });

  it("recognises each name, and only as a whole word", () => {
    for (const name of ACCOUNT_FUNCTIONS) expect(findAccountFunctions(`await ${name}(auth);`)).toEqual([name]);
    expect(findAccountFunctions("signInWithEmailAndPassword(auth, email, password)")).toEqual([]);
    expect(findAccountFunctions("mySignInAnonymouslyHelper")).toEqual([]);
  });
});
