import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense as Stream } from "react";
import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { CatalogChat } from "@/components/catalog/catalog-chat";
import { CatalogFooter } from "@/components/catalog/catalog-contact";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { LoadingLine, PageStateCard } from "@/components/catalog/page-state-card";
import { PublicFaqView } from "@/components/catalog/public-faq-view";
import { SectionEntries } from "@/components/catalog/section-entries";
import { VisitTracker } from "@/components/catalog/visit-tracker";
import { FAQ_PUBLIC_ROUTE, FAQ_PUBLIC_TITLE, type PublicFaqEntry } from "@/lib/schemas/faq";
import { getConfig } from "@/lib/server/config";
import { AppError } from "@/lib/server/errors";
import { BACK_TO_CATALOG_LABEL } from "@/lib/not-found-text";
import { loadPublicFaqEntries } from "@/lib/server/faq-page";
import { getSiteInfo, KOST_NAME } from "@/lib/server/site";
import { MAIN_CONTENT_ID } from "@/lib/skip-link";

// Public /biaya-dan-aturan page (spec kost-faq R3). Server-rendered per
// request via loadPublicFaqEntries() inside Suspense, with its own metadata,
// VisitTracker, and floating chatbot when ML_BASE_URL is configured.

// The old one-line failure text, split into title and body (design.md 9.3 (b)).
const FAQ_FAILED_TITLE = "Informasi biaya dan aturan belum bisa dimuat.";
const FAQ_FAILED_BODY = "Muat ulang halaman ini sebentar lagi.";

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
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="mx-auto outline-none max-w-[480px] px-5 pt-5 pb-10 md:max-w-[960px] md:px-6 md:pt-6 lg:max-w-[1184px] lg:px-8 lg:pt-8 lg:pb-16">
        <Suspense fallback={<FaqPageLoading />}>
          <FaqPageContent />
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <FaqFooter />
      </Suspense>
      <Stream fallback={null}>
        <CatalogChat />
      </Stream>
    </>
  );
}

async function FaqFooter() {
  await connection();
  return (
    <CatalogFooter site={getSiteInfo()} chatbotEnabled={getConfig().mlBaseUrl !== null} anchorBase="/" />
  );
}

// public-figma-v4 Task 17 (design.md 9.3 (f)): the still v4 loading line.
function FaqPageLoading() {
  return <LoadingLine className="py-4">Memuat biaya dan aturan kost…</LoadingLine>;
}

async function FaqPageContent() {
  let entries: PublicFaqEntry[];
  try {
    entries = await loadPublicFaqEntries();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      // public-figma-v4 Task 17 (Figma 67:306; design.md 9.3) replaced the
      // error-coloured box of public-redesign R8.5 with the v4 state card.
      return (
        <PageStateCard
          testId="public-faq-failed"
          alert
          headingLevel={1}
          title={FAQ_FAILED_TITLE}
          body={FAQ_FAILED_BODY}
          retryHref={FAQ_PUBLIC_ROUTE}
          back={{ href: "/", label: BACK_TO_CATALOG_LABEL }}
          className="mt-4 md:max-w-[560px]"
        />
      );
    }
    throw error;
  }

  return (
    <>
      <PublicFaqView entries={entries} site={getSiteInfo()} />
      <SectionEntries />
    </>
  );
}
