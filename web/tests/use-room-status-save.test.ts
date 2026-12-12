import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StatusNotice } from "@/components/panel/status-toast";
import type { RoomStatus } from "@/lib/schemas/room";
import type { ActionResult } from "@/lib/server/admin-action";

// panel-figma-v4 (PF35): unit tests for useRoomStatusSave with fake deferred
// Server Action promises resolved sequentially. No jsdom or extra packages are
// installed, so a minimal React hook runner drives the real hook directly.

type EffectEntry = { deps: readonly unknown[] | undefined; cleanup?: (() => void) | void };
type HookState = {
  slots: unknown[];
  effects: Map<number, EffectEntry>;
  cursor: number;
  rendering: boolean;
  needsRerender: boolean;
  run: () => void;
};

let activeHook: HookState | null = null;

function requireHook(): HookState {
  if (!activeHook) throw new Error("Hook called outside render.");
  return activeHook;
}

const sameDeps = (prev: readonly unknown[] | undefined, next: readonly unknown[] | undefined) =>
  prev !== undefined &&
  next !== undefined &&
  prev.length === next.length &&
  prev.every((value, index) => Object.is(value, next[index]));

vi.mock("react", () => ({
  useState<T>(initial: T | (() => T)) {
    const hook = requireHook();
    const index = hook.cursor++;
    if (!(index in hook.slots)) {
      hook.slots[index] = typeof initial === "function" ? (initial as () => T)() : initial;
    }
    const setState = (next: T | ((prev: T) => T)) => {
      const prev = hook.slots[index] as T;
      const value = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
      if (Object.is(prev, value)) return;
      hook.slots[index] = value;
      if (hook.rendering) {
        hook.needsRerender = true;
      } else {
        hook.run();
      }
    };
    return [hook.slots[index] as T, setState] as const;
  },
  useRef<T>(initial: T) {
    const hook = requireHook();
    const index = hook.cursor++;
    if (!(index in hook.slots)) {
      hook.slots[index] = { current: initial };
    }
    return hook.slots[index] as { current: T };
  },
  useEffect(effect: () => (() => void) | void, deps?: readonly unknown[]) {
    const hook = requireHook();
    const index = hook.cursor++;
    const previous = hook.effects.get(index);
    if (!previous || !sameDeps(previous.deps, deps)) {
      hook.effects.set(index, { deps, cleanup: previous?.cleanup });
      pendingEffects.push(() => {
        previous?.cleanup?.();
        const cleanup = effect();
        hook.effects.set(index, { deps, cleanup });
      });
    }
  },
  useSyncExternalStore<T>(_subscribe: () => () => void, getSnapshot: () => T) {
    const hook = requireHook();
    hook.cursor++;
    return getSnapshot();
  },
}));

let pendingEffects: Array<() => void> = [];

const refreshMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

type DeferredCall = {
  input: unknown;
  resolve: (result: ActionResult<unknown>) => void;
};

let calls: DeferredCall[] = [];

vi.mock("@/app/pengelola/(panel)/actions", () => ({
  setRoomStatusAction: (input: unknown) =>
    new Promise<ActionResult<unknown>>((resolve) => {
      calls.push({ input, resolve });
    }),
}));

type UndoFn = () => Promise<{ notice: StatusNotice; retry: boolean } | null>;
let shownNotices: Array<{ notice: StatusNotice; undo?: UndoFn }> = [];

vi.mock("@/components/panel/status-notice", () => ({
  useStatusNotice: () => ({
    show: (notice: StatusNotice, undo?: UndoFn) => {
      shownNotices.push({ notice, undo });
    },
  }),
}));

import { useRoomStatusSave } from "@/components/rooms/use-room-status-save";

const OK_RESULT: ActionResult<unknown> = { ok: true, data: {} };
const FAIL_RESULT: ActionResult<unknown> = {
  ok: false,
  error: { code: "INTERNAL_ERROR", message: "Gagal menyimpan status." },
};

function mountHook(initial: { code: string; status: RoomStatus; availableFrom: string | null }) {
  let props = { ...initial };
  let latest!: ReturnType<typeof useRoomStatusSave>;

  const state: HookState = {
    slots: [],
    effects: new Map(),
    cursor: 0,
    rendering: false,
    needsRerender: false,
    run() {
      let guard = 0;
      do {
        guard += 1;
        if (guard > 20) throw new Error("Too many re-renders in hook harness.");
        state.cursor = 0;
        state.rendering = true;
        state.needsRerender = false;
        pendingEffects = [];
        activeHook = state;
        try {
          // eslint-disable-next-line react-hooks/rules-of-hooks -- minimal node hook runner driving the real hook in Vitest
          latest = useRoomStatusSave(props.code, props.status, props.availableFrom);
        } finally {
          state.rendering = false;
          activeHook = null;
        }
      } while (state.needsRerender);
      const effects = pendingEffects;
      pendingEffects = [];
      for (const runEffect of effects) runEffect();
    },
  };

  state.run();

  return {
    get current() {
      return latest;
    },
    rerender(next: { code?: string; status: RoomStatus; availableFrom: string | null }) {
      props = { code: next.code ?? props.code, status: next.status, availableFrom: next.availableFrom };
      state.run();
    },
  };
}

beforeEach(() => {
  calls = [];
  shownNotices = [];
  refreshMock.mockReset();
  pendingEffects = [];
});

describe("useRoomStatusSave rapid taps (panel-figma-v4 PF35)", () => {
  it("ignores a second segment tap right away while the first save is still running (same closure and after render)", async () => {
    const hook = mountHook({ code: "CONTOH-01", status: "occupied", availableFrom: "2027-01-12" });
    const firstRender = hook.current;

    // Two taps before React re-renders: the second must be blocked synchronously.
    const first = firstRender.select("available");
    const secondSameFrame = firstRender.select("unconfirmed");
    const thirdAfterRender = hook.current.select("unconfirmed");

    expect(calls).toHaveLength(1);
    expect(calls[0].input).toEqual({ code: "CONTOH-01", status: "available", availableFrom: null });
    expect(hook.current.pending).toBe(true);
    expect(hook.current.value).toBe("available");

    calls[0].resolve(OK_RESULT);
    await Promise.all([first, secondSameFrame, thirdAfterRender]);

    expect(calls).toHaveLength(1);
    expect(hook.current.pending).toBe(false);
    expect(hook.current.value).toBe("available");
  });

  it("reverts to the last saved status, not the stale page prop, when a second quick change fails before refresh", async () => {
    const hook = mountHook({ code: "CONTOH-01", status: "occupied", availableFrom: "2027-01-12" });

    // First save succeeds; page props have not refreshed yet.
    const first = hook.current.select("available");
    expect(calls).toHaveLength(1);
    calls[0].resolve(OK_RESULT);
    await first;
    expect(hook.current.value).toBe("available");

    // Second save fails before router.refresh() arrives.
    const second = hook.current.select("unconfirmed");
    expect(calls).toHaveLength(2);
    expect(calls[1].input).toEqual({ code: "CONTOH-01", status: "unconfirmed", availableFrom: null });
    calls[1].resolve(FAIL_RESULT);
    await second;

    expect(hook.current.value).toBe("available");
    expect(shownNotices.at(-1)?.notice).toMatchObject({ kind: "error", message: "Gagal menyimpan status." });
  });

  it('"Status masih benar" right after a status change sends the latest saved status and null date, not the stale prop', async () => {
    const hook = mountHook({ code: "CONTOH-01", status: "occupied", availableFrom: "2027-01-12" });

    // Change occupied (with date) -> available; page props stay stale.
    const first = hook.current.select("available");
    calls[0].resolve(OK_RESULT);
    await first;

    // Confirm immediately before refresh arrives, and tap a second time in the same frame.
    const snap = hook.current;
    const c1 = snap.confirm();
    const c2 = snap.confirm();

    expect(calls).toHaveLength(2);
    expect(calls[1].input).toEqual({ code: "CONTOH-01", status: "available", availableFrom: null });

    calls[1].resolve(OK_RESULT);
    await Promise.all([c1, c2]);

    expect(calls).toHaveLength(2);
    expect(hook.current.value).toBe("available");
    expect(shownNotices.at(-1)?.notice).toMatchObject({
      kind: "success",
      message: "Status CONTOH-01 disimpan. Katalog sudah diperbarui.",
    });
    expect(shownNotices.at(-1)?.undo).toBeUndefined();
  });

  it('"Urungkan" after two quick status changes before refresh restores the status from the first change, not the stale initial prop', async () => {
    const hook = mountHook({ code: "CONTOH-01", status: "occupied", availableFrom: "2027-01-12" });

    // Change 1: occupied (with date) -> available.
    const first = hook.current.select("available");
    calls[0].resolve(OK_RESULT);
    await first;

    // Change 2 (still before refresh): available -> unconfirmed.
    const second = hook.current.select("unconfirmed");
    expect(calls).toHaveLength(2);
    expect(calls[1].input).toEqual({ code: "CONTOH-01", status: "unconfirmed", availableFrom: null });
    calls[1].resolve(OK_RESULT);
    await second;

    // Undo of change 2 must restore "available" with availableFrom: null.
    const undo = shownNotices.at(-1)?.undo;
    expect(undo).toBeDefined();
    const undoPromise = undo!();

    expect(calls).toHaveLength(3);
    expect(calls[2].input).toEqual({ code: "CONTOH-01", status: "available", availableFrom: null });
    calls[2].resolve(OK_RESULT);
    const result = await undoPromise;

    expect(result).toEqual({
      notice: { kind: "success", code: "CONTOH-01", message: "Status CONTOH-01 dikembalikan ke Tersedia." },
      retry: false,
    });
    expect(hook.current.value).toBe("available");
  });

  it("locks select, confirm, and undo immediately against each other while any of them is running", async () => {
    const hook = mountHook({ code: "CONTOH-01", status: "occupied", availableFrom: "2027-01-12" });

    // Save 1: occupied -> available.
    const first = hook.current.select("available");
    calls[0].resolve(OK_RESULT);
    await first;
    const undoFirst = shownNotices.at(-1)!.undo!;

    // Start undo; while undo is running, select, confirm, and a second undo must all be blocked synchronously.
    const undoRun = undoFirst();
    expect(hook.current.pending).toBe(true);
    const blockedSelect = hook.current.select("unconfirmed");
    const blockedConfirm = hook.current.confirm();
    const blockedUndo = undoFirst();

    expect(calls).toHaveLength(2);
    expect(calls[1].input).toEqual({ code: "CONTOH-01", status: "occupied", availableFrom: "2027-01-12" });

    calls[1].resolve(OK_RESULT);
    const [undoResult, , , blockedUndoResult] = await Promise.all([undoRun, blockedSelect, blockedConfirm, blockedUndo]);
    expect(undoResult?.notice.message).toBe("Status CONTOH-01 dikembalikan ke Terisi.");
    expect(blockedUndoResult).toBeNull();
    expect(hook.current.pending).toBe(false);
    expect(hook.current.value).toBe("occupied");

    // Now start a new select; while it is running, calling an earlier undo must return null without calling the action.
    const nextSelect = hook.current.select("unconfirmed");
    expect(calls).toHaveLength(3);
    const undoDuringSelect = await undoFirst();
    expect(undoDuringSelect).toBeNull();
    expect(calls).toHaveLength(3);

    calls[2].resolve(OK_RESULT);
    await nextSelect;
    expect(hook.current.value).toBe("unconfirmed");
  });

  it("ignores a stale router.refresh() from an earlier save, and still adopts external prop updates once in sync", async () => {
    const hook = mountHook({ code: "CONTOH-01", status: "occupied", availableFrom: "2027-01-12" });

    // Two quick changes before refresh 1 arrives.
    const first = hook.current.select("available");
    calls[0].resolve(OK_RESULT);
    await first;

    const second = hook.current.select("unconfirmed");
    calls[1].resolve(OK_RESULT);
    await second;
    expect(hook.current.value).toBe("unconfirmed");

    // Stale refresh 1 arrives with "available": must NOT overwrite "unconfirmed".
    hook.rerender({ status: "available", availableFrom: null });
    expect(hook.current.value).toBe("unconfirmed");

    // Refresh 2 arrives with "unconfirmed": now in sync.
    hook.rerender({ status: "unconfirmed", availableFrom: null });
    expect(hook.current.value).toBe("unconfirmed");

    // External update (e.g. AvailableFromForm saving a date while occupied, or reactivate): adopted.
    hook.rerender({ status: "occupied", availableFrom: "2027-03-01" });
    expect(hook.current.value).toBe("occupied");

    const confirmRun = hook.current.confirm();
    expect(calls).toHaveLength(3);
    expect(calls[2].input).toEqual({ code: "CONTOH-01", status: "occupied", availableFrom: "2027-03-01" });
    calls[2].resolve(OK_RESULT);
    await confirmRun;
  });
});
