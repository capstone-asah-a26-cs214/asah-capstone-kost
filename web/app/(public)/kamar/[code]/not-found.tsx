import { RoomStateChat } from "@/components/catalog/catalog-chat";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { PageStateCard } from "@/components/catalog/page-state-card";
import { BACK_TO_CATALOG_LABEL, NOT_FOUND_BODY, NOT_FOUND_TITLE } from "@/lib/not-found-text";
import { MAIN_CONTENT_ID } from "@/lib/skip-link";

// /kamar/{code} when the code is unknown, the room is a draft, or the room is
// inactive: all three get this same view (project-foundation 18.5, 18.10),
// inside the public layout. The words are the root not-found page's.
//
// public-figma-v4 Task 17 (Figma 67:339; design.md 9.3 (a), (c), (d)) replaced
// the plain heading and ink link of public-redesign R7.6: the header, then the
// v4 state card without a retry, with the way back to the catalogue.
export default function RoomNotFound() {
  return (
    <>
      <CatalogHeader context="room" />
      {/* prettier-ignore */}
      <main id={MAIN_CONTENT_ID} tabIndex={-1} data-testid="room-not-found" className="mx-auto outline-none max-w-[480px] px-5 py-8">
        <PageStateCard
          testId="room-not-found-card"
          headingLevel={1}
          title={NOT_FOUND_TITLE}
          body={NOT_FOUND_BODY}
          back={{ href: "/", label: BACK_TO_CATALOG_LABEL }}
        />
        <RoomStateChat />
      </main>
    </>
  );
}
