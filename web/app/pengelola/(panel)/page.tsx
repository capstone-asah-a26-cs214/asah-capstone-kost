import { Suspense } from "react";
import { AdminGate } from "@/components/panel/admin-gate";

// /pengelola, the minimal panel page of task 32 (8.5, 8.9, 8.19). It only
// proves the session check of panel pages; the dashboard itself belongs to
// spec room-dashboard. The session is read from the request, so it sits
// inside Suspense with a loading view.

export default function PanelPage() {
  return (
    <Suspense fallback={<PanelLoading />}>
      <AdminGate>{() => <PanelHome />}</AdminGate>
    </Suspense>
  );
}

function PanelLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      Memuat panel…
    </p>
  );
}

function PanelHome() {
  return (
    <section>
      <h1 className="text-[26px] leading-tight font-extrabold">Panel pengelola</h1>
      <p className="mt-2 text-sm text-ink-2">Ringkasan kamar akan tampil di sini.</p>
    </section>
  );
}
