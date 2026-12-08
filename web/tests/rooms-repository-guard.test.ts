import { readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { webCodeFiles } from "./helpers/panel-actions";
import { webRoot } from "./helpers/repo-files";

// Requirement 6.15, task 34: the room repository has no way to change a
// room's code or to delete a room document. A room's code is its document
// ID, so changing it would mean writing another document and deleting this
// one; neither is possible through lib/server/rooms.ts.
//
// Read from the source with the TypeScript compiler API, like the panel
// action guard of task 30. A new export of rooms.ts makes this test fail
// until it is added to the list below, so every new operation is looked at.

const ROOMS_FILE = "lib/server/rooms.ts";

const KNOWN_EXPORTS = [
  "AdminRoom",
  "INVALID_PHOTO_MESSAGE",
  "INVALID_ROOM_MESSAGE",
  "PHOTO_LIMIT_MESSAGE",
  "PublicRoom",
  "PublicRoomPhoto",
  "RoomFacilityRecord",
  "RoomSummary",
  "ROOMS_COLLECTION",
  "addRoomPhoto",
  "createRoom",
  "deactivateRoom",
  "duplicateRoomCodeMessage",
  "getAdminRoom",
  "getPublicRoom",
  "getRoomSummary",
  "listAdminRooms",
  "listPublicRooms",
  // room-management task 3 (K12): read only, for the migration script.
  "listRoomFacilityRecords",
  // Owner decision, 4 December 2026 (chatbot-conversation design 12.7):
  // otherFacilities only, for the remove-shared-room-facilities script.
  "rewriteRoomOtherFacilities",
  // room-management task 5 (R6.4).
  "reactivateRoom",
  // room-management task 6 (R8, K3).
  "PHOTO_LIST_CHANGED_MESSAGE",
  "PHOTO_NOT_FOUND_MESSAGE",
  "removeRoomPhoto",
  "reorderRoomPhotos",
  "setRoomPhotoAltText",
  "roomNotFoundMessage",
  "setRoomStatus",
  "summarizeRooms",
  "updateRoom",
  // room-management task 16 (R1.11, K16): a pure count, no write.
  "CatalogRoomCounts",
  "summarizeCatalogRooms",
  // catalog-reach task 3 (R6.1): read only, code and updatedAt for the sitemap.
  "SitemapRoom",
  "listSitemapRooms",
  // room-management task 19 (R13, K23; owner 8 December 2026): the raw read
  // for the backup and the one narrow delete of a non-public room, both for
  // the one-off script delete-non-catalog-rooms only.
  "RoomBackupValue",
  "RoomDocumentBackup",
  "listRoomDocumentsForBackup",
  "NonCatalogDeleteResult",
  "deleteNonCatalogRoom",
];

// The one function allowed to call delete(), and the only file allowed to
// name it or the backup read besides rooms.ts (room-management R13.13).
const DELETE_FUNCTION = "deleteNonCatalogRoom";
const CLEANUP_SCRIPT = "scripts/delete-non-catalog-rooms.ts";

// Calls that delete, replace, or write outside the repository's own checks.
// set() could replace a document or create one under any ID; batch() and
// bulkWriter() write many documents at once.
const FORBIDDEN_METHODS = new Set(["delete", "recursiveDelete", "set", "batch", "bulkWriter"]);

function source(file: string): ts.SourceFile {
  const text = readFileSync(path.join(webRoot, file), "utf8");
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

function hasExportModifier(node: ts.Node): boolean {
  return ts.canHaveModifiers(node) && (ts.getModifiers(node) ?? []).some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
}

function exportedNames(file: ts.SourceFile): string[] {
  const names: string[] = [];
  for (const statement of file.statements) {
    if (ts.isExportDeclaration(statement) || ts.isExportAssignment(statement)) {
      names.push(`<${ts.SyntaxKind[statement.kind]}>`);
      continue;
    }
    if (!hasExportModifier(statement)) continue;
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) names.push(declaration.name.getText(file));
    } else if (
      ts.isFunctionDeclaration(statement) ||
      ts.isTypeAliasDeclaration(statement) ||
      ts.isInterfaceDeclaration(statement) ||
      ts.isClassDeclaration(statement) ||
      ts.isEnumDeclaration(statement)
    ) {
      names.push(statement.name?.getText(file) ?? "<anonymous>");
    }
  }
  return names.sort();
}

// The name of the top-level function or const a node sits in.
function enclosingName(node: ts.Node, file: ts.SourceFile): string {
  let current: ts.Node | undefined = node;
  while (current && current.parent !== file) current = current.parent;
  if (!current) return "<top>";
  if (ts.isFunctionDeclaration(current)) return current.name?.getText(file) ?? "<anonymous>";
  if (ts.isVariableStatement(current)) return current.declarationList.declarations[0].name.getText(file);
  return `<${ts.SyntaxKind[current.kind]}>`;
}

type Call = { method: string; inside: string; text: string };

// Every call of the form x.method(...), and every element access x["method"].
function methodCalls(file: ts.SourceFile): Call[] {
  const calls: Call[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      let method: string | undefined;
      if (ts.isPropertyAccessExpression(callee)) method = callee.name.text;
      else if (ts.isElementAccessExpression(callee) && ts.isStringLiteralLike(callee.argumentExpression)) {
        method = callee.argumentExpression.text;
      }
      if (method) calls.push({ method, inside: enclosingName(node, file), text: node.getText(file).slice(0, 80) });
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return calls;
}

describe("the room repository cannot delete a room or change its code (6.15)", () => {
  const file = source(ROOMS_FILE);
  const calls = methodCalls(file);

  it("exports only the known operations", () => {
    expect(exportedNames(file)).toEqual([...KNOWN_EXPORTS].sort());
  });

  it("has no call that deletes, replaces, or writes in bulk, except the one delete of a non-public room (R13.13)", () => {
    const forbidden = calls.filter((call) => FORBIDDEN_METHODS.has(call.method));
    expect(forbidden.filter((call) => !(call.method === "delete" && call.inside === DELETE_FUNCTION))).toEqual([]);
    // Exactly one delete, a transaction's, inside deleteNonCatalogRoom.
    expect(forbidden.map((call) => [call.method, call.inside, call.text])).toEqual([
      ["delete", DELETE_FUNCTION, "transaction.delete(ref)"],
    ]);
  });

  it("deletes only after the transaction has read the room and found it is not public (R13.5)", () => {
    const text = file.getFullText();
    const body = text.slice(text.indexOf(`export async function ${DELETE_FUNCTION}`));
    const end = body.indexOf("\n}\n");
    const fn = body.slice(0, end);
    expect(fn.indexOf("transaction.get(ref)")).toBeGreaterThan(-1);
    expect(fn.indexOf("isPublicRoom(data)")).toBeGreaterThan(fn.indexOf("transaction.get(ref)"));
    expect(fn.indexOf("transaction.delete(ref)")).toBeGreaterThan(fn.indexOf("isPublicRoom(data)"));
  });

  it("does not use FieldValue.delete or import FieldValue", () => {
    const text = file.getFullText();
    expect(text).not.toMatch(/FieldValue/);
    expect(text).not.toMatch(/deleteField|recursiveDelete/);
  });

  it("refers to room documents only through roomRef()", () => {
    expect(calls.filter((call) => call.method === "doc").map((call) => call.inside)).toEqual(["roomRef"]);
  });

  it("creates a document only in createRoom", () => {
    expect(calls.filter((call) => call.method === "create").map((call) => call.inside)).toEqual(["createRoom"]);
  });
});

describe("no other application code touches the rooms collection (design, Penjaga data)", () => {
  it("names the collection only in rooms.ts", () => {
    const offenders = webCodeFiles()
      .filter((name) => name !== ROOMS_FILE)
      .filter((name) => {
        const text = readFileSync(path.join(webRoot, name), "utf8");
        return /ROOMS_COLLECTION|collection\(\s*["'`]rooms["'`]/.test(text);
      });
    expect(offenders).toEqual([]);
  });

  it("names the cleanup functions only in rooms.ts and the one-off script (R13.13)", () => {
    const users = webCodeFiles()
      .filter((name) => name !== ROOMS_FILE)
      .filter((name) => /deleteNonCatalogRoom|listRoomDocumentsForBackup/.test(readFileSync(path.join(webRoot, name), "utf8")));
    expect(users).toEqual([CLEANUP_SCRIPT]);
  });
});
