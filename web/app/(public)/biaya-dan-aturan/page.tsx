import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogChat } from "@/components/catalog/catalog-chat";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { PublicFaqView } from "@/components/catalog/public-faq-view";
import { VisitTracker } from "@/components/catalog/visit-tracker";
import { FAQ_PUBLIC_ROUTE, FAQ_PUBLIC_TITLE, type PublicFaqEntry } from "@/lib/schemas/faq";
import { getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { loadPublicFaqEntries } from "@/lib/server/faq-page";
import { getSiteInfo, KOST_NAME } from "@/lib/server/site";

// Public /biaya-dan-aturan page (spec kost-faq R3). Server-rendered per
// request via loadPublicFaqEntries() inside Suspense, with its own metadata,
// VisitTracker, and floating chatbot when ML_BASE_URL is configured.

const FAQ_FAILED_TEXT = "Informasi biaya dan aturan belum bisa dimuat. Muat ulang halaman ini sebentar lagi.";

export async function generateMetadata(): Promise<Metadata> {
  const { publicBaseUrl } = getConfig();
  const title = `${FAQ_PUBLIC_TITLE} — ${KOST_NAME}`;
  const description =
    "Aturan umum, jadwal survei kamar, akses, fasilitas bersama, dan ketentuan Kost Umik Susi Surabaya yang diverifikasi pengelola.";
  const canonicalUrl = `${publicBaseUrl}${FAQ_PUBLIC_ROUTE}`;
  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
    },
  };
}

export default function PublicFaqPage() {
  return (
    <>
      <CatalogHeader context="room" />
      <VisitTracker page="biaya_dan_aturan" />
      <main className="mx-auto max-w-[480px] px-5 pt-5 pb-24 md:max-w-[960px] md:px-6 md:pt-6 lg:max-w-[1200px] lg:px-8 lg:pt-8">
        <Suspense fallback={<FaqPageLoading />}>
          <FaqPageContent />
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <CatalogChat />
      </Suspense>
    </>
  );
}

function FaqPageLoading() {
  return (
    <p role="status" className="py-4 text-sm text-ink-2">
      Memuat biaya dan aturan kost…
    </p>
  );
}

async function FaqPageContent() {
  let entries: PublicFaqEntry[];
  try {
    entries = await loadPublicFaqEntries();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return (
        <section
          role="alert"
          data-testid="public-faq-failed"
          className="mt-4 space-y-3 rounded-2xl bg-error-bg p-4 text-error-ink"
        >
          <p className="text-sm font-semibold">{FAQ_FAILED_TEXT}</p>
          <div className="flex flex-wrap gap-3">
            <a
              href={FAQ_PUBLIC_ROUTE}
              className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink transition-colors hover:border-ink"
            >
              Muat ulang
            </a>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-base font-semibold text-error-ink underline"
            >
              Kembali ke katalog
            </Link>
          </div>
        </section>
      );
    }
    throw error;
  }

  return <PublicFaqView entries={entries} site={getSiteInfo()} />;
}
