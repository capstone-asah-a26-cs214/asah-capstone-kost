"use client";

import { usePathname } from "next/navigation";
import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { StatusToast, type StatusNotice } from "@/components/panel/status-toast";

// panel-figma-v4 R11.5 to R11.11, R15.3 ([turunan PF13, PF23]; design.md 6.4):
// the one status notice of the panel. It lives in the panel layout, so it
// stays when a changed row leaves a filtered list, and it holds no manager or
// room data of its own: only the text a row gave it and that row's undo. One
// notice at a time; a new one replaces it. It has no countdown, and goes away
// when closed or when the page path changes (a new `?status=` filter keeps
// it).

// The undo of the change a notice reports. It answers with the next notice,
// and whether "Urungkan" stays to be tried again (after a failure, R11.11).
// Returns null when the row is busy with another status save (PF35).
export type UndoRun = () => Promise<{ notice: StatusNotice; retry: boolean } | null>;

type Shown = { notice: StatusNotice; undo?: UndoRun; pending: boolean };

type StatusNoticeApi = { show: (notice: StatusNotice, undo?: UndoRun) => void };

const StatusNoticeContext = createContext<StatusNoticeApi | null>(null);

// null outside the panel layout (a test render of a row, for one): the row
// then shows no notice.
export function useStatusNotice(): StatusNoticeApi | null {
  return useContext(StatusNoticeContext);
}

export function StatusNoticeProvider({ children }: { children: ReactNode }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const runningUndo = useRef<UndoRun | null>(null);
  const show = useCallback((notice: StatusNotice, undo?: UndoRun) => setShown({ notice, undo, pending: false }), []);
  const close = useCallback(() => setShown(null), []);
  const api = useMemo(() => ({ show }), [show]);

  async function runUndo() {
    const current = shown;
    if (!current?.undo || current.pending || runningUndo.current === current.undo) return;
    const undo = current.undo;
    runningUndo.current = undo;
    setShown({ ...current, pending: true });
    let result: { notice: StatusNotice; retry: boolean } | null = null;
    try {
      result = await undo();
    } finally {
      if (runningUndo.current === undo) runningUndo.current = null;
    }
    if (!result) {
      setShown((latest) => (latest && latest.undo === undo ? { ...latest, pending: false } : latest));
      return;
    }
    // Another change may have replaced the notice meanwhile; it stays.
    setShown((latest) =>
      latest && latest.undo === undo ? { notice: result.notice, undo: result.retry ? undo : undefined, pending: false } : latest,
    );
  }

  return (
    <StatusNoticeContext.Provider value={api}>
      {children}
      {/* The path is known at request time only on dynamic pages, so the
          watcher waits behind its own Suspense (as the panel navigation). */}
      <Suspense fallback={null}>
        <PathWatcher onChange={close} />
      </Suspense>
      <StatusToast
        notice={shown?.notice ?? null}
        onUndo={shown?.undo ? () => void runUndo() : undefined}
        undoPending={shown?.pending ?? false}
        onClose={close}
      />
    </StatusNoticeContext.Provider>
  );
}

// Closes the notice when the page path changes (R11.5).
function PathWatcher({ onChange }: { onChange: () => void }) {
  const pathname = usePathname();
  const seen = useRef(pathname);
  useEffect(() => {
    if (seen.current === pathname) return;
    seen.current = pathname;
    onChange();
  }, [pathname, onChange]);
  return null;
}
