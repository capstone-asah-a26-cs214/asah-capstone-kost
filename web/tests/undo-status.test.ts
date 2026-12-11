import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { wibDate } from "@/lib/server/day";
import { statusConfirmedText, statusSavedText, statusUndoneText, undoStatusInput, wibDateOf } from "@/lib/undo-status";

// panel-figma-v4 Task 9 (R11.5 to R11.8, R11.11, R15.2; [turunan PF23]): the
// input of "Urungkan" after a status change from the room list, the texts of
// its notices, and the one Server Action the row calls.

describe("undoStatusInput", () => {
  const today = "2026-12-11";

  it("gives back an occupied status with its date while the date has not passed", () => {
    expect(undoStatusInput("CONTOH-01", { status: "occupied", availableFrom: "2026-12-21" }, today)).toEqual({
      input: { code: "CONTOH-01", status: "occupied", availableFrom: "2026-12-21" },
      dateDropped: false,
    });
  });

  it("still gives back a date of today", () => {
    expect(undoStatusInput("CONTOH-01", { status: "occupied", availableFrom: today }, today).input.availableFrom).toBe(today);
  });

  it("drops a date that has passed, and says so", () => {
    expect(undoStatusInput("CONTOH-01", { status: "occupied", availableFrom: "2026-12-10" }, today)).toEqual({
      input: { code: "CONTOH-01", status: "occupied", availableFrom: null },
      dateDropped: true,
    });
  });

  it("gives back an occupied status without a date as it was", () => {
    expect(undoStatusInput("CONTOH-01", { status: "occupied", availableFrom: null }, today)).toEqual({
      input: { code: "CONTOH-01", status: "occupied", availableFrom: null },
      dateDropped: false,
    });
  });

  it("never sends a date with any other status", () => {
    for (const status of ["available", "unconfirmed"] as const) {
      expect(undoStatusInput("CONTOH-02", { status, availableFrom: "2026-12-21" }, today)).toEqual({
        input: { code: "CONTOH-02", status, availableFrom: null },
        dateDropped: false,
      });
    }
  });
});

describe("wibDateOf", () => {
  it("matches the server's wibDate, around the WIB midnight (17.00 UTC) too", () => {
    for (const iso of [
      "2026-12-11T00:00:00.000Z",
      "2026-12-11T16:59:59.999Z",
      "2026-12-11T17:00:00.000Z",
      "2026-12-31T17:30:00.000Z",
      "2027-02-28T23:59:59.000Z",
    ]) {
      expect(wibDateOf(new Date(iso))).toBe(wibDate(new Date(iso)));
    }
    expect(wibDateOf(new Date("2026-12-11T17:00:00.000Z"))).toBe("2026-12-12");
  });
});

describe("the notice texts", () => {
  it("says the status was saved and the catalogue updated", () => {
    expect(statusSavedText("CONTOH-01")).toBe("Status CONTOH-01 disimpan. Katalog sudah diperbarui.");
  });

  it("says which status came back, and names a dropped date", () => {
    expect(statusUndoneText("CONTOH-01", "available", null)).toBe("Status CONTOH-01 dikembalikan ke Tersedia.");
    expect(statusUndoneText("CONTOH-01", "occupied", "2026-12-01")).toBe(
      "Status CONTOH-01 dikembalikan ke Terisi. Tanggal tersedia lama (1 Desember 2026) sudah lewat, jadi dikosongkan.",
    );
  });

  it('gives "Status masih benar" the saved text, with the passed date when it is dropped (R13.13)', () => {
    expect(statusConfirmedText("CONTOH-01", null)).toBe(statusSavedText("CONTOH-01"));
    expect(statusConfirmedText("CONTOH-01", "2026-12-01")).toBe(
      "Status CONTOH-01 disimpan. Katalog sudah diperbarui. Tanggal tersedia lama (1 Desember 2026) sudah lewat, jadi dikosongkan.",
    );
  });
});

describe("the row's Server Action", () => {
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

  // panel-figma-v4 Task 11: the row and the edit page share one hook.
  it("calls setRoomStatusAction of the panel's actions.ts, the action of the edit page, through callAction", () => {
    const hook = read("components/rooms/use-room-status-save.ts");
    expect(hook).toContain('import { setRoomStatusAction } from "@/app/pengelola/(panel)/actions";');
    expect(hook).toMatch(/callAction\(setRoomStatusAction, \{ code, status: next, availableFrom: null \}\)/);
    expect(hook).toMatch(/callAction\(setRoomStatusAction, input\)/);
    expect(read("components/rooms/room-row-status.tsx")).toContain('from "./use-room-status-save"');
    expect(read("components/rooms/room-edit-status.tsx")).toContain('from "./use-room-status-save"');
    expect(read("components/rooms/room-edit-status.tsx")).toContain("callAction(setRoomStatusAction,");
  });

  it("is wrapped in adminAction with the repository's setRoomStatus and the catalogue revalidation", () => {
    const actions = read("app/pengelola/(panel)/actions.ts");
    expect(actions).toMatch(
      /export const setRoomStatusAction = adminAction\(\s*setRoomStatusActionSchema,[\s\S]*?setRoomStatus\(code, status, availableFrom \?\? null\)[\s\S]*?revalidateAfterRoomChange/,
    );
  });
});
