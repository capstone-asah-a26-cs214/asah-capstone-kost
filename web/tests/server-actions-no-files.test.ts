import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { listFiles, webRoot } from "./helpers/repo-files";

// Task 38, requirement 11.17: kost-web has no Server Action that takes a
// photo file. Photos go through the route handler
// POST /api/admin/rooms/{code}/photos only.
//
// Two layers:
// - Every file with a 'use server' directive, and every shared schema, is
//   read with the TypeScript compiler. None may name File, Blob, or FormData,
//   read a body with .formData(), .arrayBuffer(), .blob(), or .bytes(), or
//   build a schema with z.file().
// - next.config.ts keeps the Server Action body limit of Next.js 16.4.6,
//   1 MB (next/dist/server/app-render/action-handler.js, the default of
//   serverActions.bodySizeLimit), so a photo of up to 5 MB could not reach
//   an action even if one were written.

const FORBIDDEN_NAMES = new Set(["File", "Blob", "FormData"]);
const FORBIDDEN_METHODS = new Set(["formData", "arrayBuffer", "blob", "bytes", "file"]);

function sourceOf(relativePath: string): ts.SourceFile {
  const text = readFileSync(path.join(webRoot, relativePath), "utf8");
  return ts.createSourceFile(relativePath, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

function hasUseServer(file: ts.SourceFile): boolean {
  let found = false;
  const visit = (node: ts.Node) => {
    if (found) return;
    if (
      ts.isExpressionStatement(node) &&
      ts.isStringLiteral(node.expression) &&
      node.expression.text === "use server"
    ) {
      found = true;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

function fileHandling(file: ts.SourceFile): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isIdentifier(node) && FORBIDDEN_NAMES.has(node.text)) {
      found.push(`${node.text} at line ${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
    }
    if (ts.isPropertyAccessExpression(node) && FORBIDDEN_METHODS.has(node.name.text)) {
      const line = file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      found.push(`.${node.name.text} at line ${line}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

const codeFiles = ["app", "lib", "components"]
  .flatMap((dir) => listFiles(dir))
  .filter((name) => /\.(ts|tsx)$/.test(name));
const actionFiles = codeFiles.filter((name) => hasUseServer(sourceOf(name)));
const schemaFiles = listFiles("lib/schemas").filter((name) => /\.ts$/.test(name));

describe("no Server Action takes a file (11.17)", () => {
  it("finds the action files it checks", () => {
    expect(actionFiles).toEqual(["app/pengelola/(panel)/actions.ts", "app/pengelola/masuk/actions.ts"]);
  });

  it.each(actionFiles)("%s names no File, Blob, or FormData and reads no file body", (name) => {
    expect(fileHandling(sourceOf(name))).toEqual([]);
  });

  it.each(schemaFiles)("schema %s has no file field", (name) => {
    expect(fileHandling(sourceOf(name))).toEqual([]);
  });

  it("keeps the 1 MB Server Action body limit of Next.js", () => {
    const config = readFileSync(path.join(webRoot, "next.config.ts"), "utf8");
    expect(config).not.toMatch(/serverActions|bodySizeLimit/);
  });
});
