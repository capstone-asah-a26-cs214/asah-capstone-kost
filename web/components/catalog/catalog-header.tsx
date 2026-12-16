import Link from "next/link";
import { connection } from "next/server";
import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { HomeIcon, MapPinIcon, MessageIcon } from "@/components/ui/icons";
import { FAQ_PUBLIC_ROUTE } from "@/lib/schemas/faq";
import { getSiteInfo, KOST_CITY, KOST_NAME } from "@/lib/server/site";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
import { publicButtonClass } from "./public-button";

// The sticky public header keeps the brand, the desktop navigation and
// the manager link from 768 px. Chat opens from the floating launcher
// or the room actions, independently of the header.

export const ROOMS_ANCHOR = "kamar";
export const LOCATION_ANCHOR = "lokasi";

const NAV_LINK_CLASS =
  "inline-flex min-h-11 items-center rounded-lg px-3 text-[14px] leading-5 font-medium text-ink-2 transition-colors hover:text-primary";

// public-figma-v4 Task 15 (Figma 66:301; design.md 9.2 (h)): on the FAQ page
// "Biaya & aturan" is the current page, in blue semibold.
const NAV_LINK_CURRENT_CLASS = `${NAV_LINK_CLASS} aria-[current=page]:font-semibold aria-[current=page]:text-primary`;

type Props = {
  context?: "catalog" | "room" | "faq";
  className?: string;
};

export function CatalogHeader({ context = "catalog", className }: Props) {
  const anchorBase = context === "catalog" ? "" : "/";

  return (
    <header
      className={["sticky top-0 z-30 border-b border-card-line bg-surface", className].filter(Boolean).join(" ")}
    >
      <div className="mx-auto flex max-w-[480px] items-center justify-between gap-3 px-5 py-3 md:max-w-[960px] md:px-6 lg:max-w-[1184px] lg:px-8">
        {/* public-redesign R13.7: the kost name underlines on hover. */}
        <Link href="/" className="group flex min-h-11 min-w-0 items-center gap-3 rounded-xl">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-surface">
            <HomeIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0">
            <span
              data-testid="header-brand-name"
              className="block text-[15px] leading-[22px] font-semibold text-ink underline-offset-4 group-hover:underline"
              translate="no"
            >
              {KOST_NAME}
            </span>
            {/* [asumsi] 12 px, not the 11 px Figma "Mikro": the caption rule of
                docs/tampilan.md (12-13 px). */}
            <span className="flex items-center gap-1 text-[12px] leading-4 font-medium text-ink-3">
              <MapPinIcon className="h-3.5 w-3.5 shrink-0" />
              {KOST_CITY}
            </span>
          </span>
        </Link>

        <nav aria-label="Navigasi utama" data-testid="header-nav" className="hidden items-center gap-1 lg:flex">
          <Link href="/" className={NAV_LINK_CLASS} aria-current={context === "catalog" ? "page" : undefined}>
            Beranda
          </Link>
          <a href={`${anchorBase}#${ROOMS_ANCHOR}`} className={NAV_LINK_CLASS}>
            Kamar
          </a>
          <a href={`${anchorBase}#${LOCATION_ANCHOR}`} className={NAV_LINK_CLASS}>
            Lokasi
          </a>
          <Link
            href={FAQ_PUBLIC_ROUTE}
            className={NAV_LINK_CURRENT_CLASS}
            aria-current={context === "faq" ? "page" : undefined}
          >
            Biaya &amp; aturan
          </Link>
        </nav>

        <Suspense fallback={null}>
          <HeaderManagerLink />
        </Suspense>
      </div>
    </header>
  );
}

async function HeaderManagerLink() {
  await connection();
  const site = getSiteInfo();
  const waUrl = whatsappGeneralUrl(site.whatsappNumber, site.name);
  if (!waUrl) return null;

  return (
    <a
      href={waUrl}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="header-whatsapp-link"
      className={`max-md:hidden shrink-0 ${publicButtonClass({ variant: "outline", size: "md" })}`}
    >
      <MessageIcon className="h-[18px] w-[18px] shrink-0" />
      Tanya pengelola
    </a>
  );
}
