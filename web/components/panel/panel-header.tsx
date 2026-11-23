import Link from "next/link";
import { KOST_NAME } from "@/lib/server/site";
import { SignOutButton } from "./sign-out-button";

// The header of every panel page (spec admin-auth R4.1, design A3): the
// panel's name ("Pengelola Kost Umik Susi", which differs from the page
// heading "Panel pengelola" that the spec 1 tests look for), a link to the
// room list of spec room-management, and the
// "Keluar" button. It holds no manager or room data, so it is rendered by
// the layout before AdminGate checks the session, and it also shows on the
// "Sesi belum bisa diperiksa" page, where signOut removes the cookie of this
// device (project-foundation T25).

export const ROOMS_LINK_PATH = "/pengelola/kamar";

export function PanelHeader() {
  return (
    <header className="border-b border-neutral-200">
      <div className="mx-auto flex max-w-md items-start justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          {/* Both links are at least 44 px high, for a finger
              (room-management R10.1). */}
          <Link href="/pengelola" className="flex min-h-11 items-center text-base font-semibold">
            Pengelola {KOST_NAME}
          </Link>
          <nav aria-label="Menu panel">
            <Link href={ROOMS_LINK_PATH} className="inline-flex min-h-11 items-center text-base underline">
              Kamar
            </Link>
          </nav>
        </div>
        <SignOutButton />
      </div>
    </header>
  );
}
