import Link from "next/link";
import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { AdminGate } from "@/components/panel/admin-gate";
import { PanelNavIcon } from "@/components/panel/panel-nav-icon";
import { SignOutButton } from "@/components/panel/sign-out-button";
import { ArrowRightIcon, ChevronRightIcon } from "@/components/ui/icons";
import { LAINNYA_NOTE, LAINNYA_TITLE, MORE_ITEMS, VIEW_CATALOG_LABEL, VIEW_CATALOG_NOTE } from "@/lib/panel-nav";

// /pengelola/lainnya (spec panel-figma-v4 R5.7, frame 83:518): the panel
// pages that are not a bottom tab, the public catalogue in a new tab, and
// "Keluar" (Q6). The rows come from lib/panel-nav.ts, so they are the side
// menu's pages in the same order, with the same prefetch rule (R5.6). The
// page reads no data, but like every panel page it checks the session with
// AdminGate before its content renders (R5.10, R15.1). It can also be opened
// from 1024 px [turunan PF5].

const LOADING_TEXT = "Memuat menu…";

const ROW_CLASS =
  "flex min-h-14 items-center gap-3 rounded-xl px-3 text-[15px] leading-6 font-medium text-ink hover:bg-page";

export default function LainnyaPage() {
  return (
    <Suspense fallback={<LainnyaLoading />}>
      <AdminGate>{() => <LainnyaSection />}</AdminGate>
    </Suspense>
  );
}

function LainnyaLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {LOADING_TEXT}
    </p>
  );
}

function LainnyaSection() {
  return (
    <section aria-labelledby="lainnya-title" className="space-y-5">
      <div className="space-y-1">
        <h1 id="lainnya-title" className="text-[26px] leading-[34px] font-bold text-ink lg:text-[30px] lg:leading-[38px]">
          {LAINNYA_TITLE}
        </h1>
        <p className="text-[15px] leading-6 text-ink-2">{LAINNYA_NOTE}</p>
      </div>
      <ul className="rounded-[20px] border border-card-line bg-surface p-2" data-testid="lainnya-rows">
        {MORE_ITEMS.map((item) => (
          <li key={item.href}>
            <Link href={item.href} prefetch={item.prefetch} className={ROW_CLASS}>
              <span
                aria-hidden="true"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong"
              >
                <PanelNavIcon name={item.icon} className="h-5 w-5" />
              </span>
              <span className="flex-1">{item.label}</span>
              <ChevronRightIcon className="h-5 w-5 shrink-0 text-ink-3" />
            </Link>
          </li>
        ))}
        <li>
          <a href="/" target="_blank" rel="noopener" className={ROW_CLASS}>
            <span
              aria-hidden="true"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-strong"
            >
              <ArrowRightIcon className="h-5 w-5" />
            </span>
            <span className="flex flex-1 flex-col">
              <span>{VIEW_CATALOG_LABEL}</span>
              <span className="text-[12px] leading-4 text-ink-3">{VIEW_CATALOG_NOTE}</span>
            </span>
          </a>
        </li>
      </ul>
      <div className="rounded-[20px] border border-card-line bg-surface p-2">
        <SignOutButton variant="row" />
      </div>
    </section>
  );
}
