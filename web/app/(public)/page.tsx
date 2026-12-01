import { Suspense } from "react";
import { CatalogChat } from "@/components/catalog/catalog-chat";
import { CatalogContact } from "@/components/catalog/catalog-contact";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { CatalogLoading, CatalogRooms } from "@/components/catalog/catalog-rooms";
import { MostAskedLoading, MostAskedRooms } from "@/components/catalog/most-asked-rooms";
import type { RawSearchParams } from "@/lib/room-filter";

// The public catalogue / (public-catalog R1; room-filter R1–R4), after
// docs/tampilan.md: the header (C14), the title and introduction (C13), then
// the rooms and filter form inside Suspense with a loading view (R1.9). Only
// CatalogRooms receives searchParams, so MostAskedRooms and CatalogContact
// (QR, share link, "Tanya pengelola", location) are never affected by filter
// parameters (room-filter R4.1–R4.4). Nothing here calls kost-ml (R7.5).
//
// "Paling banyak ditanyakan" (spec popular-rooms) comes after the room list
// and before "Tanya pengelola", in its own Suspense boundary, so it never
// holds back or breaks the other sections (popular-rooms R1.1, R4.1, R4.3).
// The place of the chat widget (model-service-chatbot) is kept as a comment
// at the end of the page, without content and without empty elements
// (R1.10, C1).

export default function CatalogPage({
  searchParams,
}: {
  searchParams?: Promise<RawSearchParams>;
}) {
  return (
    <>
      <CatalogHeader />
      <main className="mx-auto max-w-[480px] space-y-6 px-5 pt-6 pb-10 md:max-w-[960px] md:space-y-8 md:px-6 lg:max-w-[1200px] lg:px-8">
        <div className="space-y-2">
          <h1 className="text-[28px] leading-tight font-extrabold text-ink">Kamar kost dekat kampus UPN</h1>
          <p className="max-w-[70ch] text-[15px] text-ink-2">
            Lihat foto, harga, fasilitas, dan status setiap kamar, lalu tanyakan langsung ke pengelola.
          </p>
        </div>
        <Suspense fallback={<CatalogLoading />}>
          <CatalogRooms searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<MostAskedLoading />}>
          <MostAskedRooms />
        </Suspense>
        {/* Location and contact, outside the rooms' boundary, so they stay
            when the list is empty or fails (R1.7). */}
        <Suspense fallback={null}>
          <CatalogContact />
        </Suspense>
        <Suspense fallback={null}>
          <CatalogChat />
        </Suspense>
      </main>
    </>
  );
}
