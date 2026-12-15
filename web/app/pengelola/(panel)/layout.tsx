import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { PanelNav } from "@/components/panel/panel-nav";
import { StatusNoticeProvider } from "@/components/panel/status-notice";
import { KOST_NAME } from "@/lib/server/site";

// Layout of the manager panel. It does not check the session: a check in a
// layout is not enough (design "Alur login pengelola"). Every page.tsx here
// uses AdminGate instead, and a test fails for a page that does not.
//
// panel-figma-v4 R5 (K10, K11): the bottom tabs below 1024 px with the
// content at most 640 px wide in the middle, and from 1024 px a side menu of
// 256 px with the content at most 960 px wide [asumsi K11]. The navigation
// holds no manager or room data (R5.5, R15.3), so it is safe above AdminGate,
// and it also shows on the page whose session cannot be checked. The space
// at the bottom keeps the last control clear of the fixed tabs.

// DocumentSuspense waits for the request when rendering readable HTML.
export const instant = false;

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <div className="lg:flex lg:items-start">
      {/* The navigation reads the path (usePathname), which a dynamic route
          such as /pengelola/kamar/[code] only knows at request time, so it
          streams in; the fallback keeps the side menu's width. */}
      <Suspense fallback={<div aria-hidden="true" className="hidden h-svh w-64 shrink-0 lg:block print:hidden" />}>
        <PanelNav kostName={KOST_NAME} />
      </Suspense>
      <main className="mx-auto w-full max-w-[640px] min-w-0 px-5 pt-6 pb-28 lg:max-w-[960px] lg:flex-1 lg:px-8 lg:pt-8 lg:pb-10 print:max-w-none print:p-0">
        {/* panel-figma-v4 R11.5, R15.3 ([turunan PF23]): the one status
            notice of the panel, with no data of its own, so it stays when a
            changed row leaves a filtered list. */}
        <StatusNoticeProvider>{children}</StatusNoticeProvider>
      </main>
    </div>
  );
}
