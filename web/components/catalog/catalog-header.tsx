import Link from "next/link";
import { connection } from "next/server";
import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { HomeIcon, MapPinIcon, MessageIcon } from "@/components/ui/icons";
import { CHAT_WIDGET_TITLE } from "@/lib/chat-text";
import { FAQ_PUBLIC_ROUTE } from "@/lib/schemas/faq";
import { getConfig } from "@/lib/server/config";
import { getSiteInfo, KOST_CITY, KOST_NAME } from "@/lib/server/site";
import { whatsappGeneralUrl } from "@/lib/whatsapp";
import { OpenChatButton } from "./open-chat-button";
import { publicButtonClass } from "./public-button";

// Shared public header (spec public-figma-v4 R4; design.md 6.2, Figma 24:4 and
// 25:285):
// - Sticky white header at every width (`sticky top-0 z-30 bg-surface`, above
//   all page content in <main> and below the chat launcher z-40, chat dialog
//   z-50, and skip link z-[60]).
// - Phone (< 768 px): blue house box, kost name, city on a pin line, and a
//   round 44 px chatbot icon button (only with ML_BASE_URL and JavaScript,
//   R4.3). No WhatsApp link here: the phone reaches the manager through the
//   bottom bar of / (Task 10).
// - From 768 px: two outlined buttons, "Tanya chatbot" (same condition) and
//   "Tanya pengelola" (general wa.me message). Without WHATSAPP_NUMBER the
//   manager button is not rendered (R4.4); since public-figma-v4 Task 10 the
//   note WHATSAPP_MISSING_NOTE shows in the phone bottom bar and the footer.
// - From 1024 px: the Figma navigation with anchors to the parts of / (R4.2).
// No filled button sits in the header, because the one filled button of a
// screen belongs to its content (R2.2). Clicks on the chatbot buttons before
// the widget is ready are queued (public-redesign R13.1).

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

        <div className="flex shrink-0 items-center gap-2">
          <Suspense fallback={null}>
            <CatalogHeaderActions />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

async function CatalogHeaderActions() {
  await connection();
  const { mlBaseUrl } = getConfig();
  const site = getSiteInfo();
  const waUrl = whatsappGeneralUrl(site.whatsappNumber, site.name);
  const chatbotEnabled = mlBaseUrl !== null;
  const outline = publicButtonClass({ variant: "outline", size: "md" });

  return (
    <>
      {chatbotEnabled && (
        <>
          <OpenChatButton
            label={CHAT_WIDGET_TITLE}
            variant="icon"
            testId="header-chatbot-icon"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-primary shadow-card md:hidden"
          />
          <OpenChatButton
            label={CHAT_WIDGET_TITLE}
            showIcon
            testId="header-chatbot-button"
            className={`max-md:hidden ${outline}`}
          />
        </>
      )}
      {waUrl && (
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="header-whatsapp-link"
          className={`max-md:hidden ${outline}`}
        >
          <MessageIcon className="h-[18px] w-[18px] shrink-0" />
          Tanya pengelola
        </a>
      )}
    </>
  );
}
