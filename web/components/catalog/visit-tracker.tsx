"use client";

import { useEffect } from "react";
import {
  buildVisitPageKey,
  captureAndResolveTrafficSource,
  claimVisitSlotInTab,
  type VisitFilterFlags,
} from "@/lib/visit-attribution";

// Lightweight public-page visit tracker (spec business-indicators R2.3, R2.4;
// BI4). Renders nothing, stores valid `?dari=` attribution in sessionStorage,
// and fires POST /api/visits at most once per page/filter key per tab session.
// Any failure is silently ignored so the public page is never affected.

export const VISITS_API_PATH = "/api/visits";

type Props =
  | { page: "katalog"; filters: VisitFilterFlags }
  | { page: "kamar"; roomCode: string }
  | { page: "biaya_dan_aturan" };

function sendVisitBeacon(payload: string): void {
  try {
    if (typeof navigator.sendBeacon === "function") {
      const queued = navigator.sendBeacon(VISITS_API_PATH, payload);
      if (queued) return;
    }
    void fetch(VISITS_API_PATH, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: payload,
      keepalive: true,
      credentials: "same-origin",
    }).catch(() => undefined);
  } catch {
    // Visit recording is best-effort and never interrupts the visitor (R2.4).
  }
}

export function VisitTracker(props: Props) {
  const page = props.page;
  const roomCode = props.page === "kamar" ? props.roomCode : undefined;
  const ac = props.page === "katalog" ? props.filters.ac : false;
  const kmd = props.page === "katalog" ? props.filters.kmd : false;
  const rumah = props.page === "katalog" ? props.filters.rumah : false;
  const tersedia = props.page === "katalog" ? props.filters.tersedia : false;

  useEffect(() => {
    const source = captureAndResolveTrafficSource();
    const filters = page === "katalog" ? { ac, kmd, rumah, tersedia } : undefined;
    const key = buildVisitPageKey(page, roomCode, filters);
    if (!claimVisitSlotInTab(key)) return;

    const body =
      page === "kamar"
        ? { page: "kamar", room_code: roomCode, source }
        : page === "biaya_dan_aturan"
          ? { page: "biaya_dan_aturan", source }
          : { page: "katalog", source, filters };
    sendVisitBeacon(JSON.stringify(body));
  }, [page, roomCode, ac, kmd, rumah, tersedia]);

  return null;
}
