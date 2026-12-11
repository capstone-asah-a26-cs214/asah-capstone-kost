import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adminActionOptions } from "@/lib/server/admin-action";
import { panelExports } from "./helpers/panel-actions";

// panel-figma-v4 Task 11 (R13, R15.2; CLAUDE.md 7: every manager Server
// Action is wrapped in adminAction()): every Server Action the parts of the
// edit page /pengelola/kamar/[code] call comes from the panel's actions.ts and
// was made by adminAction(), which refuses a call without a session cookie and
// the admin claim. The calls themselves without a session are refused in
// tests/emulator/panel-actions.test.ts and in e2e/room-edit-v4.spec.ts; photo
// uploads go through the route handler, refused without a session in
// tests/emulator/photo-upload-checks.test.ts.

const ACTIONS_FILE = "app/pengelola/(panel)/actions.ts";

// The client parts of the edit page that call a Server Action.
const EDIT_PAGE_PARTS = [
  "components/rooms/use-room-status-save.ts",
  "components/rooms/room-edit-status.tsx",
  "components/rooms/room-form.tsx",
  "components/rooms/verification-control.tsx",
  "components/rooms/activity-control.tsx",
  "components/rooms/photo-list.tsx",
  "components/rooms/price-estimate-card.tsx",
] as const;

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

function importedActions(file: string): string[] {
  const source = read(file);
  const match = source.match(/import \{([^}]*)\} from "@\/app\/pengelola\/\(panel\)\/actions";/);
  return match ? match[1].split(",").map((name) => name.trim()).filter(Boolean) : [];
}

const exports = await panelExports();

describe("the Server Actions of the edit page (R13, R15.2)", () => {
  it("are imported only from the panel's actions.ts", () => {
    for (const file of EDIT_PAGE_PARTS) {
      const source = read(file);
      expect(source, file).not.toMatch(/["']use server["']/);
      expect(source, file).not.toMatch(/from "@\/lib\/server\//);
    }
  });

  it.each(EDIT_PAGE_PARTS.map((file) => [file] as const))("%s calls only actions made by adminAction()", (file) => {
    const names = importedActions(file);
    for (const name of names) {
      const entry = exports.find((item) => item.file === ACTIONS_FILE && item.name === name);
      expect(entry, `${file}: ${name}`).toBeDefined();
      expect(adminActionOptions(entry!.value), `${file}: ${name}`).toBeDefined();
    }
  });

  it("covers the status, date, data, verification, activity, photo, and price actions", () => {
    const all = new Set(EDIT_PAGE_PARTS.flatMap(importedActions));
    for (const name of ["setRoomStatusAction", "updateRoomAction", "deactivateRoomAction", "reactivateRoomAction", "simulateRoomPriceAction"]) {
      expect(all.has(name), name).toBe(true);
    }
    // The photo list's order, delete, and alternative text actions.
    expect(importedActions("components/rooms/photo-list.tsx").length).toBeGreaterThan(0);
  });
});
