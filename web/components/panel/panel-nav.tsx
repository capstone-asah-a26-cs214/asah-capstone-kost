"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRightIcon, HomeIcon } from "@/components/ui/icons";
import { buttonClass } from "@/components/ui/button-class";
import {
  activeSideItem,
  activeTab,
  BOTTOM_TABS,
  isFormPage,
  PANEL_NAME_LABEL,
  PANEL_NAV_LABEL,
  SIDE_MENU_ITEMS,
  VIEW_CATALOG_CARD_LABEL,
  VIEW_CATALOG_NOTE,
} from "@/lib/panel-nav";
import { PanelNavIcon } from "./panel-nav-icon";
import { SignOutButton } from "./sign-out-button";

// The navigation of the manager panel (spec panel-figma-v4 R5; design.md
// 6.1): bottom tabs below 1024 px and a side menu from 1024 px, both from
// lib/panel-nav.ts. It reads the path only: no Firestore, no cookie, no room
// data, no counts or badges (R5.5, R15.3), so the layout renders it outside
// AdminGate. Pages of business data are linked without prefetch (R5.6). Both
// are hidden when printing (R5.9), so the poster and the monthly summary
// print as before.

export function PanelNav({ kostName }: { kostName: string }) {
  const pathname = usePathname() ?? "";
  const tab = activeTab(pathname);
  const sideItem = activeSideItem(pathname);
  return (
    <>
      <nav
        aria-label={PANEL_NAV_LABEL}
        className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-card-line bg-surface px-4 py-5 lg:flex print:hidden"
      >
        <Link href="/pengelola" className="flex min-h-11 items-center gap-3 rounded-xl px-2">
          <span
            aria-hidden="true"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-surface"
          >
            <HomeIcon className="h-5 w-5" />
          </span>
          <span className="flex flex-col">
            <span className="text-[15px] leading-5 font-bold text-ink">{kostName}</span>
            <span className="text-[12px] leading-4 text-ink-3">{PANEL_NAME_LABEL}</span>
          </span>
        </Link>
        <ul className="flex flex-col gap-1">
          {SIDE_MENU_ITEMS.map((item) => {
            const current = item.href === sideItem;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  prefetch={item.prefetch}
                  aria-current={current ? "page" : undefined}
                  className={
                    current
                      ? "on-primary flex min-h-11 items-center gap-3 rounded-xl bg-primary px-3 text-[14px] leading-5 font-semibold text-surface"
                      : "flex min-h-11 items-center gap-3 rounded-xl px-3 text-[14px] leading-5 font-medium text-ink-2 hover:bg-page hover:text-ink"
                  }
                >
                  <PanelNavIcon name={item.icon} className="h-5 w-5 shrink-0" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto flex flex-col gap-3">
          {/* [Q1] Soft, not blue: on a desktop this card is on every screen,
              next to the page's own filled button (R3.4). */}
          <a
            href="/"
            target="_blank"
            rel="noopener"
            className={`${buttonClass({ variant: "soft", size: "md" })} w-full justify-between`}
          >
            <span className="flex flex-col items-start py-1.5">
              <span>{VIEW_CATALOG_CARD_LABEL}</span>
              <span className="text-[12px] leading-4 font-medium">{VIEW_CATALOG_NOTE}</span>
            </span>
            <ArrowRightIcon className="h-4 w-4 shrink-0" />
          </a>
          <SignOutButton variant="side" />
        </div>
      </nav>

      {isFormPage(pathname) ? null : (
        <nav
          aria-label={PANEL_NAV_LABEL}
          data-panel-bottom-nav=""
          className="fixed inset-x-0 bottom-0 z-30 border-t border-card-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
        >
          <ul className="mx-auto grid max-w-[640px] grid-cols-4">
            {BOTTOM_TABS.map((item) => {
              const current = item.href === tab;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={item.prefetch}
                    aria-current={current ? "page" : undefined}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[12px] leading-4 ${
                      current ? "font-semibold text-primary-strong" : "font-medium text-ink-2 hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-8 w-14 items-center justify-center rounded-full ${
                        current ? "bg-primary text-surface" : ""
                      }`}
                    >
                      <PanelNavIcon name={item.icon} className="h-5 w-5" />
                    </span>
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </>
  );
}
