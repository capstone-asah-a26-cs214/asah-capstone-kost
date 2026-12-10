import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import { BACK_TO_CATALOG_LABEL, NOT_FOUND_BODY, NOT_FOUND_TITLE } from "@/lib/not-found-text";
import { MAIN_CONTENT_ID } from "@/lib/skip-link";

// /kamar/{code} when the code is unknown, the room is a draft, or the room is
// inactive: all three get this same view (project-foundation 18.5, 18.10),
// inside the public layout, so it takes the public style (public-redesign
// R7.6): ink text and an ink underlined link back to the catalogue. The words
// are the root not-found page's.
export default function RoomNotFound() {
  return (
    <main id={MAIN_CONTENT_ID} tabIndex={-1} data-testid="room-not-found" className="mx-auto outline-none max-w-[480px] px-5 py-8">
      <h1 className="text-[28px] leading-tight font-bold text-ink">{NOT_FOUND_TITLE}</h1>
      <p className="mt-2 max-w-[60ch] text-[16px] text-ink-2">{NOT_FOUND_BODY}</p>
      <Link
        href="/"
        className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-[16px] font-bold text-ink underline underline-offset-4 transition-colors hover:decoration-2"
      >
        <ArrowRightIcon className="h-4 w-4 shrink-0 rotate-180" />
        {BACK_TO_CATALOG_LABEL}
      </Link>
    </main>
  );
}
