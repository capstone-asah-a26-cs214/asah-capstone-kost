import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { webRoot } from "./helpers/repo-files";

// Requirement 9.19 (owner, 20 November 2026): an action without input can be
// called without an argument, and an action that needs input cannot. The
// rule lives in the types of adminAction(), so it is checked by compiling
// tests/types/admin-action-calls.ts with the project's tsconfig.json. That
// file marks the calls that must not compile with @ts-expect-error, so the
// check fails both when a call that should compile does not and when a call
// that should not compile does.

const CALLS_FILE = path.join(webRoot, "tests", "types", "admin-action-calls.ts");

function compile(): string[] {
  const configPath = path.join(webRoot, "tsconfig.json");
  const read = ts.readConfigFile(configPath, ts.sys.readFile);
  if (read.error) throw new Error(ts.flattenDiagnosticMessageText(read.error.messageText, "\n"));
  const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, webRoot);
  const program = ts.createProgram({
    rootNames: [path.join(webRoot, "next-env.d.ts"), CALLS_FILE],
    options: { ...parsed.options, incremental: false, tsBuildInfoFile: undefined, noEmit: true },
  });
  return ts.getPreEmitDiagnostics(program).map((diagnostic) => {
    const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
    if (!diagnostic.file || diagnostic.start === undefined) return message;
    const { line } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
    return `${path.relative(webRoot, diagnostic.file.fileName)}:${line + 1} ${message}`;
  });
}

describe("how panel actions may be called (9.19)", () => {
  it("compiles the allowed calls and refuses a call without the input an action needs", { timeout: 120_000 }, () => {
    expect(compile()).toEqual([]);
  });
});
