import { beforeEach, describe, expect, it, vi } from "vitest";

// Task 36, requirements 9.7 and 17.1, T38: the paths the revalidate module
// refreshes. next/cache is replaced, so the calls are recorded instead of
// needing a Next.js request.

const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));

const {
  revalidateAfterFaqChange,
  revalidateAfterKostProfileChange,
  revalidateAfterRoomChange,
  revalidateNothing,
  revalidateRoomPages,
} = await import("@/lib/server/revalidate");

beforeEach(() => {
  revalidatePath.mockClear();
});

const calls = () => revalidatePath.mock.calls.map((args) => [...args]);

describe("revalidateRoomPages (17.1, T38)", () => {
  it("refreshes the catalogue, the room page, and every panel page for one room", () => {
    revalidateRoomPages("A-01");
    expect(calls()).toEqual([["/"], ["/kamar/A-01"], ["/pengelola", "layout"]]);
  });

  it("tidies the code first, so the room page path is the public one", () => {
    revalidateRoomPages(" a-01 ");
    expect(calls()).toContainEqual(["/kamar/A-01"]);
    expect(calls()).not.toContainEqual(["/kamar/ a-01 "]);
  });

  it.each([["A/B"], [""], ["kode dengan spasi"], [undefined], [42]])(
    "refreshes only the catalogue and the panel for the code %j, which has no page",
    (code) => {
      revalidateRoomPages(code);
      expect(calls()).toEqual([["/"], ["/pengelola", "layout"]]);
    },
  );

  it("never refreshes a manager path as a room page or a public path as the panel", () => {
    revalidateRoomPages("B-02");
    for (const [path, type] of calls()) {
      if (type === "layout") expect(path).toBe("/pengelola");
      else expect(path === "/" || path.startsWith("/kamar/")).toBe(true);
    }
  });
});

describe("revalidateAfterRoomChange, the adminAction() argument (9.7, T39)", () => {
  it("passes on the code the handler returned, not the input", () => {
    revalidateAfterRoomChange({ code: "X-99" }, { code: "C-03" });
    expect(calls()).toEqual([["/"], ["/kamar/C-03"], ["/pengelola", "layout"]]);
  });
});

describe("revalidateAfterKostProfileChange and revalidateNothing (price-prediction Tahap 2)", () => {
  it("refreshes the catalogue and the panel layout after kostProfile changes (public-refresh R1.11)", () => {
    revalidateAfterKostProfileChange();
    expect(calls()).toEqual([["/"], ["/pengelola", "layout"]]);
  });

  it("refreshes nothing for read-only simulation actions", () => {
    revalidateNothing();
    expect(calls()).toEqual([]);
  });

  it("refreshes catalogue, /biaya-dan-aturan, and panel layout after FAQ changes (kost-faq R2)", () => {
    revalidateAfterFaqChange();
    expect(calls()).toEqual([["/"], ["/biaya-dan-aturan"], ["/pengelola", "layout"]]);
  });
});
