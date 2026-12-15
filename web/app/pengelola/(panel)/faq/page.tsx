import Link from "next/link";
import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { AdminGate } from "@/components/panel/admin-gate";
import { FaqManager } from "@/components/panel/faq-manager";
import { LoadFailed } from "@/components/rooms/load-failed";
import { pageTitleClass } from "@/components/ui/form-styles";
import {
  type AdminFaqEntry,
  FAQ_PANEL_ROUTE,
  FAQ_PANEL_TITLE,
  FAQ_PUBLIC_ROUTE,
} from "@/lib/schemas/faq";
import { AppError } from "@/lib/server/errors";
import { listAdminFaqEntries } from "@/lib/server/faq";

// /pengelola/faq (spec kost-faq R2, keputusan pemilik repo 2 Desember 2026).
// Manager-only page protected by AdminGate inside Suspense; never cached.

export default function AdminFaqPage() {
  return (
    <Suspense fallback={<FaqLoading />}>
      <AdminGate>{() => <FaqSection />}</AdminGate>
    </Suspense>
  );
}

function FaqLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      Memuat daftar FAQ…
    </p>
  );
}

async function FaqSection() {
  let entries: AdminFaqEntry[];
  try {
    entries = await listAdminFaqEntries();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return (
        <LoadFailed
          title="Daftar FAQ belum bisa dimuat"
          message={error.message}
          retryHref={FAQ_PANEL_ROUTE}
        />
      );
    }
    throw error;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/pengelola"
          className="inline-flex min-h-11 items-center text-base font-semibold text-primary underline underline-offset-4 hover:text-primary-strong"
        >
          Kembali ke ringkasan
        </Link>
        <Link
          href={FAQ_PUBLIC_ROUTE}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4 hover:text-primary-strong"
        >
          Lihat halaman publik
        </Link>
      </div>

      <header className="space-y-1.5">
        <h1 className={pageTitleClass}>{FAQ_PANEL_TITLE}</h1>
        <p className="text-sm text-ink-2">
          Kelola pertanyaan umum dan aturan kost. Hanya entri berstatus Terverifikasi dan aktif yang tampil di halaman
          Biaya &amp; aturan serta dipakai chatbot.
        </p>
      </header>

      <FaqManager entries={entries} />
    </div>
  );
}
