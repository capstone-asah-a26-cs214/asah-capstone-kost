import Link from "next/link";
import { INDICATOR_ROUTES } from "@/lib/business-indicators";
import { CHAT_ANSWERS_ROUTE } from "@/lib/chat-topics";
import { OWNER_SUMMARY_ROUTE } from "@/lib/owner-summary";
import { PROMOTION_ROUTES } from "@/lib/room-promotion";
import { FAQ_PANEL_ROUTE } from "@/lib/schemas/faq";
import { KOST_PROFILE_ROUTE } from "@/lib/schemas/kost-profile";
import { MAINTENANCE_LINK_TEXT, MAINTENANCE_ROUTE } from "@/lib/schemas/maintenance-log";
import { KOST_NAME } from "@/lib/server/site";
import { SignOutButton } from "./sign-out-button";

// The header of every panel page (spec admin-auth R4.1, design A3): the
// panel's name ("Pengelola Kost Umik Susi", which differs from the heading
// "Ringkasan kamar" of the dashboard /pengelola that the e2e tests look
// for; room-dashboard D5), a link to the
// room list of spec room-management, and the
// "Keluar" button. It holds no manager or room data, so it is rendered by
// the layout before AdminGate checks the session, and it also shows on the
// "Sesi belum bisa diperiksa" page, where signOut removes the cookie of this
// device (project-foundation T25).

export const ROOMS_LINK_PATH = "/pengelola/kamar";

// The dark header of docs/tampilan.md, "Panel" (design A13): a small
// "Pengelola" label over the kost name in one link, whose accessible name
// stays "Pengelola Kost Umik Susi" (the space between the two lines is real
// text). The "Kamar" link stays although the mockup has none, because
// room-management R1.9 needs a link to the room list.
export function PanelHeader() {
  return (
    <header className="bg-panel-bg text-panel-ink print:hidden">
      <div className="mx-auto flex max-w-[480px] items-start justify-between gap-3 px-5 py-3">
        <div className="min-w-0">
          {/* Every link is at least 44 px high, for a finger
              (room-management R10.1; room-promotion R5.2). */}
          <Link href="/pengelola" className="flex min-h-11 flex-col justify-center">
            <span className="text-xs font-semibold tracking-wide text-panel-label uppercase">Pengelola</span>{" "}
            <span className="text-base font-bold">{KOST_NAME}</span>
          </Link>
          <nav aria-label="Menu panel" className="flex flex-wrap gap-x-4">
            <Link
              href={ROOMS_LINK_PATH}
              className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4"
            >
              Kamar
            </Link>
            <Link
              href={KOST_PROFILE_ROUTE}
              className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4"
            >
              Profil kost
            </Link>
            <Link
              href={FAQ_PANEL_ROUTE}
              className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4"
            >
              FAQ
            </Link>
            <Link
              href={INDICATOR_ROUTES.page}
              className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4"
            >
              Indikator
            </Link>
            {/* owner-insights R1.12, R4.7: no prefetch, so no business data
                is fetched ahead into the route cache (catalog-reach R10.5). */}
            <Link
              href={OWNER_SUMMARY_ROUTE}
              prefetch={false}
              className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4"
            >
              Ringkasan
            </Link>
            <Link
              href={CHAT_ANSWERS_ROUTE}
              prefetch={false}
              className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4"
            >
              Chatbot
            </Link>
            {/* maintenance-log R4.7: manager-only notes, no prefetch. */}
            <Link
              href={MAINTENANCE_ROUTE}
              prefetch={false}
              className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4"
            >
              {MAINTENANCE_LINK_TEXT}
            </Link>
            <Link
              href={PROMOTION_ROUTES.share}
              className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4"
            >
              Bagikan
            </Link>
            <Link
              href={PROMOTION_ROUTES.poster}
              className="inline-flex min-h-11 items-center text-[15px] font-semibold underline underline-offset-4"
            >
              Poster
            </Link>
          </nav>
        </div>
        <SignOutButton />
      </div>
    </header>
  );
}
