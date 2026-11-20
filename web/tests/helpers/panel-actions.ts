import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { listFiles, webRoot } from "./repo-files";

// Finds the panel's Server Actions by reading the files, so that an action
// added later is tested without changing a test (9.12).

export const PANEL_DIR = "app/pengelola/(panel)";
export const SIGN_IN_ACTIONS_FILE = "app/pengelola/masuk/actions.ts";

// Every actions.ts under app/pengelola/(panel)/, at any depth.
export function panelActionFiles(): string[] {
  return listFiles(PANEL_DIR).filter((file) => file.split("/").pop() === "actions.ts");
}

// The two places a 'use server' directive may be (9.2, design T2).
export function isAllowedUseServerFile(file: string): boolean {
  return file === SIGN_IN_ACTIONS_FILE || (file.startsWith(`${PANEL_DIR}/`) && file.endsWith("/actions.ts"));
}

// Code of web/ that can end up in the application: everything except tests,
// end-to-end tests, dependencies, and build output. Scripts are included; a
// 'use server' there would be just as wrong.
const SKIPPED_DIRS = new Set(["tests", "e2e", "node_modules", ".next", "test-results", "coverage", "public"]);
const CODE_FILE = /\.(ts|tsx|js|jsx|mjs|cjs|mts|cts)$/;

export function webCodeFiles(): string[] {
  const top = listFiles(".")
    .map((file) => file.replace(/^\.\//, ""))
    .filter((file) => !SKIPPED_DIRS.has(file.split("/")[0]));
  return top.filter((file) => CODE_FILE.test(file));
}

// The directive in either quote style, anywhere in the file: at the top, or
// inline in a function body. A comment that quotes it counts too, on purpose.
const USE_SERVER = /(["'])use server\1/;

export function hasUseServer(file: string): boolean {
  return USE_SERVER.test(readFileSync(path.join(webRoot, file), "utf8"));
}

// The exports allowed to redirect from their handler. adminAction() does not
// call revalidate when the handler redirects (9.18, T28), so an action that
// changes data must return instead. Only signOut redirects, and it changes no
// catalogue data; adding another one is the owner's decision (9.11, owner,
// 20 November 2026).
export const MAY_REDIRECT_FROM_HANDLER = ["app/pengelola/(panel)/actions.ts#signOut"];

export type PanelActionDeclaration = {
  file: string;
  name: string;
  // Set when the export is not written as `export const NAME = adminAction(...)`,
  // which is the only form the scan below can follow.
  problem?: string;
  // The handler, or a function of the same file it refers to, refers to
  // redirect() or permanentRedirect() of next/navigation.
  redirects: boolean;
  // The module the third argument of adminAction() is imported from, or null
  // when it is not a name imported from a module (a local function, an
  // inline function, or missing). T39: it must be REVALIDATE_MODULE.
  revalidateFrom: string | null;
};

// T39: every panel action except signOut passes a function of
// lib/server/revalidate.ts as the third argument of adminAction(), so a
// successful save always refreshes the catalogue, the room page, and the
// panel (9.7, 17.1). signOut changes no catalogue data.
export const REVALIDATE_MODULE = "@/lib/server/revalidate";
export const MAY_SKIP_REVALIDATE_MODULE = ["app/pengelola/(panel)/actions.ts#signOut"];

const NAVIGATION_MODULE = "next/navigation";
const REDIRECT_FUNCTIONS = new Set(["redirect", "permanentRedirect"]);

// Reads every panel actions.ts as TypeScript source and, for each export,
// whether its handler can redirect. The scan follows the handler into the
// functions and constants of the same file; it cannot follow a call into
// another module, which the emulator half of the guard covers for actions
// that accept no input (tests/emulator/panel-actions.test.ts).
export function panelActionDeclarations(): PanelActionDeclaration[] {
  const found: PanelActionDeclaration[] = [];
  for (const file of panelActionFiles()) {
    const text = readFileSync(path.join(webRoot, file), "utf8");
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);

    const redirectNames = new Set<string>();
    const navigationNamespaces = new Set<string>();
    const topLevel = new Map<string, ts.Node>();
    const importedFrom = new Map<string, string>();
    for (const statement of source.statements) {
      if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
        const imports = statement.importClause?.namedBindings;
        if (imports && ts.isNamedImports(imports)) {
          for (const element of imports.elements) importedFrom.set(element.name.text, statement.moduleSpecifier.text);
        }
        if (statement.moduleSpecifier.text !== NAVIGATION_MODULE) continue;
        const bindings = statement.importClause?.namedBindings;
        if (bindings && ts.isNamespaceImport(bindings)) navigationNamespaces.add(bindings.name.text);
        if (bindings && ts.isNamedImports(bindings)) {
          for (const element of bindings.elements) {
            const imported = (element.propertyName ?? element.name).text;
            if (REDIRECT_FUNCTIONS.has(imported)) redirectNames.add(element.name.text);
          }
        }
      } else if (ts.isFunctionDeclaration(statement) && statement.name) {
        topLevel.set(statement.name.text, statement);
      } else if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          if (ts.isIdentifier(declaration.name) && declaration.initializer) {
            topLevel.set(declaration.name.text, declaration.initializer);
          }
        }
      }
    }

    // True when the node refers to a redirect function, directly, through the
    // next/navigation namespace, through a dynamic import of next/navigation,
    // or through a function or constant of this file that does.
    const canRedirect = (start: ts.Node): boolean => {
      const visited = new Set<string>();
      let result = false;
      const visit = (node: ts.Node): void => {
        if (result) return;
        if (ts.isIdentifier(node)) {
          if (redirectNames.has(node.text)) result = true;
          const local = topLevel.get(node.text);
          if (local && !visited.has(node.text)) {
            visited.add(node.text);
            visit(local);
          }
        } else if (
          ts.isPropertyAccessExpression(node) &&
          ts.isIdentifier(node.expression) &&
          navigationNamespaces.has(node.expression.text) &&
          REDIRECT_FUNCTIONS.has(node.name.text)
        ) {
          result = true;
        } else if (
          ts.isCallExpression(node) &&
          node.expression.kind === ts.SyntaxKind.ImportKeyword &&
          node.arguments.some((argument) => ts.isStringLiteral(argument) && argument.text === NAVIGATION_MODULE)
        ) {
          result = true;
        }
        if (!result) ts.forEachChild(node, visit);
      };
      visit(start);
      return result;
    };

    const isExported = (node: ts.Node) =>
      ts.canHaveModifiers(node) &&
      (ts.getModifiers(node) ?? []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword);

    for (const statement of source.statements) {
      // Types leave nothing behind at run time.
      if (ts.isTypeAliasDeclaration(statement) || ts.isInterfaceDeclaration(statement)) continue;
      if (ts.isExportDeclaration(statement) || ts.isExportAssignment(statement)) {
        if (ts.isExportDeclaration(statement) && statement.isTypeOnly) continue;
        found.push({ file, name: statement.getText(source), problem: "export statement", redirects: false, revalidateFrom: null });
        continue;
      }
      if (!isExported(statement)) continue;
      if (!ts.isVariableStatement(statement)) {
        const name = (statement as { name?: ts.Identifier }).name?.text ?? statement.getText(source).slice(0, 40);
        found.push({ file, name, problem: "not an `export const`", redirects: false, revalidateFrom: null });
        continue;
      }
      for (const declaration of statement.declarationList.declarations) {
        const name = declaration.name.getText(source);
        const call = declaration.initializer;
        if (
          !ts.isIdentifier(declaration.name) ||
          !call ||
          !ts.isCallExpression(call) ||
          !ts.isIdentifier(call.expression) ||
          call.expression.text !== "adminAction" ||
          call.arguments.length < 2
        ) {
          found.push({ file, name, problem: "not `= adminAction(schema, handler, ...)`", redirects: false, revalidateFrom: null });
          continue;
        }
        const revalidate = call.arguments[2];
        found.push({
          file,
          name,
          redirects: canRedirect(call.arguments[1]),
          revalidateFrom: revalidate && ts.isIdentifier(revalidate) ? (importedFrom.get(revalidate.text) ?? null) : null,
        });
      }
    }
  }
  return found;
}

export type PanelExport = { file: string; name: string; value: unknown };

// Every export of every panel actions.ts, loaded the way the application
// loads it, through the module's own path.
export async function panelExports(): Promise<PanelExport[]> {
  const found: PanelExport[] = [];
  for (const file of panelActionFiles()) {
    const loaded = (await import(pathToFileURL(path.join(webRoot, file)).href)) as Record<string, unknown>;
    for (const [name, value] of Object.entries(loaded)) found.push({ file, name, value });
  }
  return found;
}
