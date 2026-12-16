import Link from "next/link";
import { NEW_ROOM_PATH } from "@/components/rooms/room-list";
import { buttonClass } from "@/components/ui/button-class";
import { EyeIcon, ImageIcon, PlusIcon, ShareIcon } from "@/components/ui/icons";
import { MORE_ITEMS, type PanelNavItem } from "@/lib/panel-nav";

// panel-figma-v4 R9.3, R9.4, R3.4, R3.5 ([turunan PF21]; Figma 28:48 and
// 29:278): "Aksi cepat" below 1024 px and the blue "Promosikan kamar
// tersedia" card. "Bagikan" and "Poster" keep the prefetch of the panel
// navigation (lib/panel-nav.ts), so the dashboard links behave as the menu.

export const QUICK_ACTIONS_TITLE = "Aksi cepat";
export const QUICK_ADD_ROOM_TEXT = "Tambah kamar";
export const QUICK_SHARE_TEXT = "Bagikan";
export const QUICK_POSTER_TEXT = "Poster";
export const QUICK_CATALOG_TEXT = "Lihat katalog";
export const NEW_TAB_TEXT = "(membuka tab baru)";

export const PROMOTE_TITLE = "Promosikan kamar tersedia";
export const PROMOTE_TEXT = "Kirim daftar kamar tersedia ke grup kampus atau cetak poster A4 ber-QR.";

function navItem(href: string): PanelNavItem {
  const item = MORE_ITEMS.find((entry) => entry.href === href);
  if (!item) throw new Error(`No panel item for ${href}`);
  return item;
}
export const SHARE_ITEM = navItem("/pengelola/bagikan");
export const POSTER_ITEM = navItem("/pengelola/poster");

const TILE_CLASS =
  "flex min-h-11 flex-col items-center justify-start gap-2 rounded-2xl border border-card-line bg-surface px-1 py-3 text-center text-[12px] leading-4 font-medium text-ink hover:border-primary-strong";
const TILE_ICON_CLASS = "flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-primary-strong";

export function QuickActions() {
  return (
    <section aria-labelledby="quick-actions-title" data-testid="quick-actions" className="space-y-3 lg:hidden print:hidden">
      <h2 id="quick-actions-title" className="text-[18px] leading-[26px] font-semibold text-ink">
        {QUICK_ACTIONS_TITLE}
      </h2>
      <ul className="motion-trail grid grid-cols-4 gap-2">
        <li>
          <Link href={NEW_ROOM_PATH} data-testid="quick-action" className={TILE_CLASS}>
            <span aria-hidden="true" className={TILE_ICON_CLASS}>
              <PlusIcon className="h-5 w-5" />
            </span>
            {QUICK_ADD_ROOM_TEXT}
          </Link>
        </li>
        <li>
          <Link href={SHARE_ITEM.href} prefetch={SHARE_ITEM.prefetch} data-testid="quick-action" className={TILE_CLASS}>
            <span aria-hidden="true" className={TILE_ICON_CLASS}>
              <ShareIcon className="h-5 w-5" />
            </span>
            {QUICK_SHARE_TEXT}
          </Link>
        </li>
        <li>
          <Link href={POSTER_ITEM.href} prefetch={POSTER_ITEM.prefetch} data-testid="quick-action" className={TILE_CLASS}>
            <span aria-hidden="true" className={TILE_ICON_CLASS}>
              <ImageIcon className="h-5 w-5" />
            </span>
            {QUICK_POSTER_TEXT}
          </Link>
        </li>
        <li>
          {/* The public catalogue in a new tab, as on /pengelola/lainnya. */}
          <a href="/" target="_blank" rel="noopener" data-testid="quick-action" className={TILE_CLASS}>
            <span aria-hidden="true" className={TILE_ICON_CLASS}>
              <EyeIcon className="h-5 w-5" />
            </span>
            {QUICK_CATALOG_TEXT}
            <span className="sr-only"> {NEW_TAB_TEXT}</span>
          </a>
        </li>
      </ul>
    </section>
  );
}

// "Bagikan" is the yellow fill on the blue ground below 1024 px (onPrimary:
// no ink edge). From 1024 px it turns into a white outline on the blue ground
// (white 1.5 px edge and text, no fill, 5.17:1), so the blue "Tambah kamar" of
// the dashboard heading is the only filled button of the wide dashboard
// (owner, 11 December 2026; R3.4). The lg: classes are written out in full,
// because Tailwind only builds the classes it finds whole in the source, and
// they win over the base classes from 1024 px. "Poster" is Lembut.
export const PROMOTE_SHARE_CLASS = `${buttonClass({ variant: "accent", size: "md", onPrimary: true })} lg:border-[1.5px] lg:border-surface lg:bg-transparent lg:text-surface lg:hover:bg-surface/10`;

// The decorative circle
// sits in the bottom right corner; the content keeps a right padding wider
// than the part of the circle inside the card, so the circle is never behind
// the white text or a button (R4.3).
export function PromoteCard() {
  return (
    <section
      aria-labelledby="promote-title"
      data-testid="promote-card"
      className="on-primary relative overflow-hidden rounded-2xl bg-primary p-5 text-surface print:hidden"
    >
      <span
        aria-hidden="true"
        data-testid="promote-circle"
        className="pointer-events-none absolute -right-8 -bottom-8 h-24 w-24 rounded-full bg-surface/10"
      />
      <div data-testid="promote-content" className="relative space-y-3 pr-16">
        <h2 id="promote-title" className="text-[17px] leading-6 font-semibold">
          {PROMOTE_TITLE}
        </h2>
        <p className="text-[13px] leading-5">{PROMOTE_TEXT}</p>
        <div className="flex flex-wrap gap-2">
          <Link
            href={SHARE_ITEM.href}
            prefetch={SHARE_ITEM.prefetch}
            data-testid="promote-share"
            className={PROMOTE_SHARE_CLASS}
          >
            <ShareIcon className="h-4 w-4" />
            {QUICK_SHARE_TEXT}
          </Link>
          <Link
            href={POSTER_ITEM.href}
            prefetch={POSTER_ITEM.prefetch}
            data-testid="promote-poster"
            className={buttonClass({ variant: "soft", size: "md" })}
          >
            <ImageIcon className="h-4 w-4" />
            {QUICK_POSTER_TEXT}
          </Link>
        </div>
      </div>
    </section>
  );
}
