import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { setRoomStatusAction } from "@/app/pengelola/(panel)/actions";
import { useStatusNotice, type UndoRun } from "@/components/panel/status-notice";
import type { StatusNotice } from "@/components/panel/status-toast";
import { callAction, type ClientActionError } from "@/lib/action-client";
import type { RoomStatus } from "@/lib/schemas/room";
import { statusConfirmedText, statusSavedText, statusUndoneText, undoStatusInput, wibDateOf } from "@/lib/undo-status";

// panel-figma-v4 R11, R13.2, R13.13 ([turunan PF23, PF25]; design.md 6.4 and
// 7.2): saving a room status on tap, shared by the room list row and the edit
// page, so both behave the same. It calls setRoomStatusAction (adminAction,
// the availableFrom rule of the repository, statusUpdatedAt from the server's
// clock, the catalogue revalidated) with no date: a status chosen on the
// segment never keeps "Tersedia mulai" (R11.3). The new choice shows at once;
// after a failure the stored status shows again. The status that stays
// follows the server's answer after router.refresh(). The notice is the panel
// layout's, with "Urungkan".
//
// `confirm` is "Status masih benar" of the edit page (K15): the stored status
// is saved again, so its time is renewed (room-management R4.3), with the
// stored date while it has not passed, and a notice without "Urungkan".
//
// `ready` is false before the page is hydrated (no JavaScript, R11.13): the
// controls are then disabled.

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
  // The choice shown before the server's answer comes back; dropped when the
  // stored status (the arguments) changes.
  const [chosen, setChosen] = useState<RoomStatus | null>(null);
  const [stored, setStored] = useState({ status, availableFrom });
  if (stored.status !== status || stored.availableFrom !== availableFrom) {
    setStored({ status, availableFrom });
    setChosen(null);
  }
  const [pending, setPending] = useState(false);

  async function select(next: RoomStatus) {
    if (pending || next === (chosen ?? status)) return;
    const previous = { status, availableFrom };
    setChosen(next);
    setPending(true);
    const result = await callAction(setRoomStatusAction, { code, status: next, availableFrom: null });
    setPending(false);
    if (!result.ok) {
      setChosen(null);
      notices?.show(statusErrorNotice(result.error));
      return;
    }
    router.refresh();
    // The undo may run after the row has left a filtered list, so it holds
    // only what it needs: the earlier status and date, and the router.
    const undo: UndoRun = async () => {
      const { input, dateDropped } = undoStatusInput(code, previous, wibDateOf(new Date()));
      const answer = await callAction(setRoomStatusAction, input);
      if (!answer.ok) return { notice: statusErrorNotice(answer.error), retry: true };
      // Without this a quick undo kept the undone choice on the screen: the
      // arguments go from the earlier status to the same status, so nothing
      // above drops it ([turunan PF34]).
      setChosen(input.status);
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
    if (pending) return;
    // The same rule as "Urungkan": the stored date comes along only while it
    // has not passed.
    const { input, dateDropped } = undoStatusInput(code, { status, availableFrom }, wibDateOf(new Date()));
    setPending(true);
    const result = await callAction(setRoomStatusAction, input);
    setPending(false);
    if (!result.ok) {
      notices?.show(statusErrorNotice(result.error));
      return;
    }
    router.refresh();
    notices?.show({ kind: "success", code, message: statusConfirmedText(code, dateDropped ? availableFrom : null) });
  }

  return { value: chosen ?? status, pending, ready, select, confirm };
}
