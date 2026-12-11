import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { CatalogChat } from "@/components/catalog/catalog-chat";
import { CatalogFooter } from "@/components/catalog/catalog-contact";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { PublicFaqView } from "@/components/catalog/public-faq-view";
import { VisitTracker } from "@/components/catalog/visit-tracker";
import { FAQ_PUBLIC_ROUTE, FAQ_PUBLIC_TITLE, type PublicFaqEntry } from "@/lib/schemas/faq";
import { getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { loadPublicFaqEntries } from "@/lib/server/faq-page";
import { getSiteInfo, KOST_NAME } from "@/lib/server/site";
import { MAIN_CONTENT_ID } from "@/lib/skip-link";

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

// public-figma-v4 Task 15 (design.md 9.2 (h), (i)): the header marks "Biaya &
// aturan" as the current page, and the navy footer closes the page as on the
// other public pages; it keeps its bottom room for the floating launcher.
export default function PublicFaqPage() {
  return (
    <>
      <CatalogHeader context="faq" />
      <VisitTracker page="biaya_dan_aturan" />
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="mx-auto outline-none max-w-[480px] px-5 pt-5 pb-10 md:max-w-[960px] md:px-6 md:pt-6 lg:max-w-[1200px] lg:px-8 lg:pt-8 lg:pb-16">
        <Suspense fallback={<FaqPageLoading />}>
          <FaqPageContent />
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <FaqFooter />
      </Suspense>
      <Suspense fallback={null}>
        <CatalogChat />
      </Suspense>
    </>
  );
}

async function FaqFooter() {
  await connection();
  return (
    <CatalogFooter site={getSiteInfo()} chatbotEnabled={getConfig().mlBaseUrl !== null} anchorBase="/" />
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
          className="mt-4 space-y-3 rounded-xl bg-error-bg p-4 text-error-ink"
        >
          <p className="text-[15px] font-bold">{FAQ_FAILED_TEXT}</p>
          {/* public-redesign R8.5: the retry is an outlined white button and
              the way back an ink underlined link, like every public link. */}
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={FAQ_PUBLIC_ROUTE}
              className="inline-flex min-h-11 items-center rounded-md border-2 border-control-line bg-surface px-4 text-base font-bold text-ink transition-colors hover:border-ink"
            >
              Muat ulang
            </a>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center text-base font-bold text-ink underline underline-offset-4 transition-colors hover:decoration-2"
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
