import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  type BackupFileCheck,
  type BackupManifest,
  checkBackup,
  EXPECTED_PUBLIC_ROOMS,
  isCatalogRoomData,
  leftoverCodes,
  md5Base64,
  photoFileName,
  planCleanup,
  type RawRoom,
  refusalText,
  relatedCounts,
  remainingProblem,
  roomFileName,
  targetLine,
} from "../scripts/non-catalog-room-cleanup";
import { webRoot } from "./helpers/repo-files";
import { stripComments } from "./helpers/source-text";

// room-management task 19 (R13.1 to R13.11; K25 to K27): the pure rules of
// the one-off cleanup of non-catalogue rooms. Made-up rooms.

function raw(code: string, data: Record<string, unknown> = {}): RawRoom {
  return {
    code,
    data: {
      isActive: true,
      verificationStatus: "verified",
      status: "available",
      dataSource: "manager",
      name: "Nama rahasia",
      monthlyPrice: 750_000,
      photos: [],
      updatedAt: { __timestamp: "2026-12-01T03:00:00.000Z" },
      ...data,
    },
  };
}

function publicRooms(n: number): RawRoom[] {
  return Array.from({ length: n }, (_, i) => raw(`P-${String(i + 1).padStart(2, "0")}`));
}

const TARGETS = [
  raw("UJI-01", { verificationStatus: "draft" }),
  raw("X-01", { isActive: false }),
  raw("SIM-01", { isActive: false, verificationStatus: "draft", dataSource: "simulated" }),
];

describe("planCleanup (R13.1, R13.4, R13.5)", () => {
  it("targets every room that is not active and verified, by code, and keeps the 20 public rooms", () => {
    const plan = planCleanup([...TARGETS, ...publicRooms(EXPECTED_PUBLIC_ROOMS)]);
    expect(plan.targets.map((room) => room.code)).toEqual(["SIM-01", "UJI-01", "X-01"]);
    expect(plan.publicCodes).toHaveLength(20);
    expect(plan.refusals).toEqual([]);
    expect(EXPECTED_PUBLIC_ROOMS).toBe(20);
  });

  it("uses the public rule of rooms.ts", () => {
    expect(isCatalogRoomData({ isActive: true, verificationStatus: "verified" })).toBe(true);
    expect(isCatalogRoomData({ isActive: true, verificationStatus: "draft" })).toBe(false);
    expect(isCatalogRoomData({ isActive: false, verificationStatus: "verified" })).toBe(false);
    expect(isCatalogRoomData({ isActive: "true", verificationStatus: "verified" })).toBe(false);
  });

  it("refuses when the catalogue holds 19 or 21 rooms", () => {
    for (const n of [19, 21]) {
      const plan = planCleanup([...TARGETS, ...publicRooms(n)]);
      expect(plan.refusals).toEqual([{ kind: "public-count", publicRooms: n }]);
      expect(refusalText(plan.refusals[0])).toBe(`Ditolak: kamar publik ${n}, bukan tepat 20. Tidak ada yang dihapus.`);
    }
  });

  it("refuses a target that is active and verified, even if the target rule is wrong", () => {
    const plan = planCleanup([...TARGETS, ...publicRooms(20)], () => true);
    expect(plan.refusals).toContainEqual({ kind: "public-target", codes: publicRooms(20).map((room) => room.code) });
  });
});

describe("remainingProblem (R13.10)", () => {
  it("accepts exactly 20 public rooms and nothing else", () => {
    expect(remainingProblem(publicRooms(20))).toBeNull();
    expect(remainingProblem(publicRooms(19))).toMatch(/tersisa 19 kamar/);
    expect(remainingProblem([...publicRooms(19), TARGETS[0]])).toMatch(/1 bukan publik/);
  });
});

describe("relatedCounts and the report line (R13.6, K27)", () => {
  const sources = {
    statusEvents: [{ roomCode: "UJI-01" }, { roomCode: "UJI-01" }, { roomCode: "P-01" }],
    clickDays: [{ counts: { "UJI-01": 3, "P-01": 9 } }, { counts: { "UJI-01": 2 } }, {}],
    visitDays: [{ rooms: { "UJI-01": 4 } }, { rooms: null }],
    maintenanceLogs: [{ location: "UJI-01" }, { location: "shared" }],
  };

  it("counts events, clicks, visits, and maintenance notes of one code", () => {
    expect(relatedCounts("UJI-01", sources)).toEqual({ statusEvents: 2, whatsappClicks: 5, roomVisits: 4, maintenanceLogs: 1 });
    expect(relatedCounts("X-01", sources)).toEqual({ statusEvents: 0, whatsappClicks: 0, roomVisits: 0, maintenanceLogs: 0 });
  });

  it("prints only the fields the owner asked for, never a name or a price", () => {
    const line = targetLine(raw("UJI-01", { verificationStatus: "draft", photos: [{}, {}] }), 6, relatedCounts("UJI-01", sources));
    expect(line).toBe(
      "sasaran UJI-01: aktif=ya verifikasi=draft sumber_data=manager status=available foto=2 (objek 6) updatedAt=2026-12-01T03:00:00.000Z roomStatusEvents=2 klik_wa=5 kunjungan=4 perawatan=1 chatEvents=tidak menyimpan kode kamar",
    );
    expect(line).not.toContain("Nama rahasia");
    expect(line).not.toContain("750");
  });
});

describe("the backup (R13.7, R13.8, R13.11; K25)", () => {
  const content = Buffer.from("foto-uji");
  const md5 = md5Base64(content);
  const objectPath = "rooms/UJI-01/p1/thumb.webp";
  const manifest: BackupManifest = {
    createdAt: "2026-12-08T00:00:00.000Z",
    targets: [{ code: "UJI-01", objects: [{ path: objectPath, size: content.length, md5 }] }],
  };
  const live = new Map([["UJI-01", [{ path: objectPath, size: content.length, md5 }]]]);
  const files = new Map<string, BackupFileCheck>([[photoFileName("UJI-01", objectPath), { exists: true, size: content.length, md5 }]]);
  const readFile = (name: string) => files.get(name) ?? { exists: false, size: 0, md5: "" };
  const readJson = (code: string) => (code === "UJI-01" ? raw("UJI-01") : null);

  it("lays out the folder by code", () => {
    expect(roomFileName("UJI-01")).toBe("rooms/UJI-01.json");
    expect(photoFileName("UJI-01", objectPath)).toBe("photos/UJI-01/p1/thumb.webp");
    expect(() => photoFileName("UJI-01", "rooms/P-01/p1/thumb.webp")).toThrow();
    expect(() => photoFileName("UJI-01", "rooms/UJI-01/../P-01/x")).toThrow();
  });

  it("matches when every target, its JSON, and every object copy are there", () => {
    expect(checkBackup(manifest, [raw("UJI-01")], live, readFile, readJson)).toEqual([]);
  });

  it("refuses without a manifest, a target missing from it, a missing JSON or copy, a changed copy, or a new object", () => {
    expect(checkBackup(null, [raw("UJI-01")], live, readFile, readJson)).toHaveLength(1);
    expect(checkBackup(manifest, [raw("UJI-01"), raw("X-01")], live, readFile, readJson)).toEqual(["X-01: tidak ada di cadangan."]);
    expect(checkBackup(manifest, [raw("UJI-01")], live, readFile, () => null)).toHaveLength(1);
    expect(checkBackup(manifest, [raw("UJI-01")], live, () => ({ exists: false, size: 0, md5: "" }), readJson)).toHaveLength(1);
    expect(checkBackup(manifest, [raw("UJI-01")], live, () => ({ exists: true, size: 1, md5: "x" }), readJson)).toHaveLength(1);
    const more = new Map([["UJI-01", [...live.get("UJI-01")!, { path: "rooms/UJI-01/p2/og.jpg", size: 3, md5: "y" }]]]);
    expect(checkBackup(manifest, [raw("UJI-01")], more, readFile, readJson)).toHaveLength(1);
    const changed = new Map([["UJI-01", [{ path: objectPath, size: content.length, md5: "lain" }]]]);
    expect(checkBackup(manifest, [raw("UJI-01")], changed, readFile, readJson)).toHaveLength(1);
  });

  it("ignores codes of the manifest that are no longer targets, and names them as leftovers when their document is gone", () => {
    expect(checkBackup(manifest, [], new Map(), readFile, readJson)).toEqual([]);
    expect(leftoverCodes(manifest, publicRooms(20))).toEqual(["UJI-01"]);
    expect(leftoverCodes(manifest, [raw("UJI-01")])).toEqual([]);
    expect(leftoverCodes(null, [])).toEqual([]);
  });
});

describe("scripts/delete-non-catalog-rooms.ts (R13.2, R13.3, R13.9, R13.13)", () => {
  const source = stripComments(readFileSync(path.join(webRoot, "scripts/delete-non-catalog-rooms.ts"), "utf8"));
  const dryRun = source.slice(source.indexOf('if (mode === "dry-run")'), source.indexOf("const manifest = readManifest(backupDir);"));

  it("deletes nothing on the dry-run path: no delete or write call in main() before the write branch, nor in the backup", () => {
    const mainBeforeWrite = source.slice(
      source.indexOf("async function main("),
      source.indexOf("const manifest = readManifest(backupDir);"),
    );
    const backup = source.slice(source.indexOf("async function writeBackup("), source.indexOf("async function deleteObjectsOf("));
    expect(dryRun).toContain("return;");
    for (const part of [mainBeforeWrite, backup]) {
      expect(part.length).toBeGreaterThan(100);
      expect(part).not.toMatch(/deleteNonCatalogRoom\(|deleteObject\(|deleteObjectsOf\(|saveObject\(|\.(set|update|delete|add|create)\(/);
    }
  });

  it("deletes room documents only through deleteNonCatalogRoom and objects only under rooms/<code>/", () => {
    expect(source.match(/deleteNonCatalogRoom\(/g)).toHaveLength(1);
    expect(source).toContain("listObjects(objectPrefix(code))");
    expect(source).not.toMatch(/deleteFiles|recursiveDelete|collection\([^)]*\)\.doc\(/);
  });

  it("touches no history collection except to read it", () => {
    expect(source.match(/getDb\(\)/g)).toHaveLength(1);
    expect(source.match(/\.collection\(/g)).toHaveLength(4);
    expect(source.match(/read\(db\.collection\(\w+_COLLECTION\)\)/g)).toHaveLength(4);
    expect(source).toContain("(await collection.get()).docs.map((doc) => doc.data())");
    expect(source).not.toMatch(/collection\.(add|doc|set|update|delete)\(/);
  });

  it("refuses a key file and an emulator project without demo-, and needs both emulators together", () => {
    expect(source).toContain("keyFileRefusal(process.env)");
    expect(source).toContain('project.startsWith("demo-")');
    expect(source).toContain("FIREBASE_STORAGE_EMULATOR_HOST");
  });

  it("is run through npm with the same flags as the other admin scripts", () => {
    const scripts = JSON.parse(readFileSync(path.join(webRoot, "package.json"), "utf8")).scripts;
    expect(scripts["delete-non-catalog-rooms"]).toBe(
      "node --env-file-if-exists=.env.local --conditions=react-server --import tsx scripts/delete-non-catalog-rooms.ts",
    );
  });
});
