"use client";

import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { setRoomStatusAction } from "@/app/pengelola/(panel)/actions";
import { useStatusNotice, type UndoRun } from "@/components/panel/status-notice";
import type { StatusNotice } from "@/components/panel/status-toast";
import { RoomStatusSegment } from "@/components/rooms/room-status-segment";
import { callAction, type ClientActionError } from "@/lib/action-client";
import type { RoomStatus } from "@/lib/schemas/room";
import { statusSavedText, statusUndoneText, undoStatusInput, wibDateOf } from "@/lib/undo-status";

// panel-figma-v4 R11 ([turunan PF23]; design.md 6.4 and 7.2): the status
// segment of one active row of the room list, saved on tap. It calls the same
// Server Action as the edit page (setRoomStatusAction: adminAction, the
// availableFrom rule of the repository, statusUpdatedAt from the server's
// clock, the catalogue revalidated), with no date: a status chosen here never
// keeps "Tersedia mulai" (R11.3). The new choice shows at once and only this
// row is busy; after a failure the stored status shows again. The status that
// stays follows the server's answer after router.refresh().
//
// Before the page is hydrated (no JavaScript, R11.13) the segment is disabled;
// the row's link still opens the edit page.

const subscribeNothing = () => () => {};

function errorNotice(error: ClientActionError): StatusNotice {
  const fieldMessage = error.details?.find((item) => item.field === "availableFrom")?.message;
  return {
    kind: "error",
    message: fieldMessage ?? error.message,
    signIn: error.code === "UNAUTHENTICATED" ? true : undefined,
  };
}

export function RoomRowStatus({
  code,
  status,
  availableFrom,
}: {
  code: string;
  status: RoomStatus;
  availableFrom: string | null;
}) {
  const router = useRouter();
  const notices = useStatusNotice();
  const hydrated = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  // The choice shown before the server's answer comes back; dropped when the
  // stored status (the props) changes.
  const [chosen, setChosen] = useState<RoomStatus | null>(null);
  const [stored, setStored] = useState({ status, availableFrom });
  if (stored.status !== status || stored.availableFrom !== availableFrom) {
    setStored({ status, availableFrom });
    setChosen(null);
  }
  const [pending, setPending] = useState(false);

  async function save(next: RoomStatus) {
    if (pending) return;
    const previous = { status, availableFrom };
    setChosen(next);
    setPending(true);
    const result = await callAction(setRoomStatusAction, { code, status: next, availableFrom: null });
    setPending(false);
    if (!result.ok) {
      setChosen(null);
      notices?.show(errorNotice(result.error));
      return;
    }
    router.refresh();
    // The undo may run after this row has left a filtered list, so it holds
    // only what it needs: the earlier status and date, and the router.
    const undo: UndoRun = async () => {
      const { input, dateDropped } = undoStatusInput(code, previous, wibDateOf(new Date()));
      const answer = await callAction(setRoomStatusAction, input);
      if (!answer.ok) return { notice: errorNotice(answer.error), retry: true };
      router.refresh();
      return {
        notice: {
          kind: "success",
          message: statusUndoneText(code, input.status, dateDropped ? previous.availableFrom : null),
        },
        retry: false,
      };
    };
    notices?.show({ kind: "success", message: statusSavedText(code) }, undo);
  }

  return (
    <RoomStatusSegment
      code={code}
      value={chosen ?? status}
      pending={pending}
      onSelect={hydrated ? (next) => void save(next) : undefined}
    />
  );
}
