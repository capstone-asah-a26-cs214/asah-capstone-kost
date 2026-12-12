import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { setRoomStatusAction } from "@/app/pengelola/(panel)/actions";
import { useStatusNotice, type UndoRun } from "@/components/panel/status-notice";
import type { StatusNotice } from "@/components/panel/status-toast";
import { callAction, type ClientActionError } from "@/lib/action-client";
import type { RoomStatus } from "@/lib/schemas/room";
import { statusConfirmedText, statusSavedText, statusUndoneText, undoStatusInput, wibDateOf } from "@/lib/undo-status";

// panel-figma-v4 R11, R13.2, R13.13 ([turunan PF23, PF25, PF34, PF35];
// design.md 6.4 and 7.2): saving a room status on tap, shared by the room
// list row and the edit page, so both behave the same. It calls
// setRoomStatusAction (adminAction, the availableFrom rule of the repository,
// statusUpdatedAt from the server's clock, the catalogue revalidated) with no
// date: a status chosen on the segment never keeps "Tersedia mulai" (R11.3).
// The new choice shows at once; after a failure the latest saved status shows
// again. `saved` and `savedRef` track the latest status and date stored by
// this hook so quick taps ("Status masih benar", a second status change, or
// "Urungkan") never send stale page props while router.refresh() is still in
// flight, and `busyRef` locks select, confirm, and undo synchronously (PF35).
//
// `confirm` is "Status masih benar" of the edit page (K15): the latest saved
// status is saved again, so its time is renewed (room-management R4.3), with
// its date while it has not passed, and a notice without "Urungkan".
//
// `ready` is false before the page is hydrated (no JavaScript, R11.13): the
// controls are then disabled.

type SavedStatus = { status: RoomStatus; availableFrom: string | null };

const subscribeNothing = () => () => {};

export function statusErrorNotice(error: ClientActionError): StatusNotice {
  const fieldMessage = error.details?.find((item) => item.field === "availableFrom")?.message;
  return {
    kind: "error",
    message: fieldMessage ?? error.message,
    signIn: error.code === "UNAUTHENTICATED" ? true : undefined,
  };
}

export function useRoomStatusSave(code: string, status: RoomStatus, availableFrom: string | null) {
  const router = useRouter();
  const notices = useStatusNotice();
  const ready = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  // Latest status and date known to be stored on the server; updated right
  // away on every successful select, confirm, or undo before router.refresh()
  // finishes ([turunan PF35]).
  const [saved, setSaved] = useState<SavedStatus>({ status, availableFrom });
  // Optimistic choice while a select is in flight; cleared on finish or failure.
  const [chosen, setChosen] = useState<RoomStatus | null>(null);
  const [pending, setPending] = useState(false);

  // Last props received from the server and the local write we expect props to
  // catch up to (null once synced or before any local write).
  const [serverProps, setServerProps] = useState<{ code: string; status: RoomStatus; availableFrom: string | null }>({
    code,
    status,
    availableFrom,
  });
  const [expected, setExpected] = useState<SavedStatus | null>(null);

  if (serverProps.code !== code) {
    setServerProps({ code, status, availableFrom });
    setSaved({ status, availableFrom });
    setChosen(null);
    setExpected(null);
  } else if (serverProps.status !== status || serverProps.availableFrom !== availableFrom) {
    setServerProps({ code, status, availableFrom });
    if (expected === null) {
      // External update (e.g. "Simpan tanggal" or "Aktifkan kembali").
      setSaved({ status, availableFrom });
      if (!pending) setChosen(null);
    } else if (expected.status === status && expected.availableFrom === availableFrom) {
      // Server props caught up with our latest local write.
      setExpected(null);
      if (!pending) setChosen(null);
    } else if (
      !pending &&
      status === "occupied" &&
      expected.status === "occupied" &&
      availableFrom !== serverProps.availableFrom &&
      availableFrom !== expected.availableFrom
    ) {
      // "Simpan tanggal" updated the date while status remained occupied.
      setSaved({ status, availableFrom });
      setExpected(null);
      setChosen(null);
    }
    // Otherwise: a stale router.refresh() from an earlier save — ignore it.
  }

  // Synchronous refs for rapid taps before React re-renders; only accessed in
  // effects and event handlers (never during render).
  const busyRef = useRef(false);
  const savedRef = useRef<SavedStatus>({ status, availableFrom });

  useEffect(() => {
    savedRef.current = saved;
  }, [saved]);

  function commitSaved(next: SavedStatus, mode: "write" | "confirm") {
    savedRef.current = next;
    setSaved(next);
    setChosen(null);
    if (mode === "write") {
      setExpected(next);
    } else {
      setExpected((current) =>
        current !== null || next.status !== status || next.availableFrom !== availableFrom ? next : null,
      );
    }
  }

  async function select(next: RoomStatus) {
    if (busyRef.current || next === savedRef.current.status) return;
    const previous = savedRef.current;
    busyRef.current = true;
    setChosen(next);
    setPending(true);
    let result;
    try {
      result = await callAction(setRoomStatusAction, { code, status: next, availableFrom: null });
    } finally {
      busyRef.current = false;
      setPending(false);
    }
    if (!result.ok) {
      setChosen(null);
      notices?.show(statusErrorNotice(result.error));
      return;
    }
    commitSaved({ status: next, availableFrom: null }, "write");
    router.refresh();
    // The undo may run after the row has left a filtered list, so it holds
    // only what it needs: the earlier saved status/date, the synchronous lock,
    // and the router.
    const undo: UndoRun = async () => {
      if (busyRef.current) return null;
      const { input, dateDropped } = undoStatusInput(code, previous, wibDateOf(new Date()));
      busyRef.current = true;
      setPending(true);
      let answer;
      try {
        answer = await callAction(setRoomStatusAction, input);
      } finally {
        busyRef.current = false;
        setPending(false);
      }
      if (!answer.ok) return { notice: statusErrorNotice(answer.error), retry: true };
      // Commit immediately so a quick undo or follow-up tap sees the restored
      // status and date before router.refresh() arrives ([turunan PF34, PF35]).
      commitSaved({ status: input.status, availableFrom: input.availableFrom }, "write");
      router.refresh();
      return {
        notice: {
          kind: "success",
          code,
          message: statusUndoneText(code, input.status, dateDropped ? previous.availableFrom : null),
        },
        retry: false,
      };
    };
    notices?.show({ kind: "success", code, message: statusSavedText(code) }, undo);
  }

  async function confirm() {
    if (busyRef.current) return;
    // The same rule as "Urungkan": the latest saved status and date come along,
    // dropping the date if it has passed.
    const current = savedRef.current;
    const { input, dateDropped } = undoStatusInput(code, current, wibDateOf(new Date()));
    busyRef.current = true;
    setPending(true);
    let result;
    try {
      result = await callAction(setRoomStatusAction, input);
    } finally {
      busyRef.current = false;
      setPending(false);
    }
    if (!result.ok) {
      notices?.show(statusErrorNotice(result.error));
      return;
    }
    commitSaved({ status: input.status, availableFrom: input.availableFrom }, "confirm");
    router.refresh();
    notices?.show({ kind: "success", code, message: statusConfirmedText(code, dateDropped ? current.availableFrom : null) });
  }

  return { value: chosen ?? saved.status, pending, ready, select, confirm };
}
