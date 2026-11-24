import { Suspense } from "react";
import { CatalogContact } from "@/components/catalog/catalog-contact";
import { CatalogHeader } from "@/components/catalog/catalog-header";
import { CatalogLoading, CatalogRooms } from "@/components/catalog/catalog-rooms";

// The public catalogue / (public-catalog R1), after docs/tampilan.md: the
// header (C14), the title and introduction (C13), then the rooms inside
// Suspense with a loading view (R1.9). The room list is rendered on the
// server, so its content is in the first HTML (R7.6). Nothing here calls
// kost-ml (R7.5).
//
// Places for the sections of other specs, without content and without empty
// elements (R1.10, C1):
// - "Paling banyak ditanyakan" (popular-rooms) comes after the room list;
// - the chat widget (model-service-chatbot) comes at the end of the page.

export default function CatalogPage() {
  return (
    <>
      <CatalogHeader />
      <main className="mx-auto max-w-[480px] space-y-6 px-5 pt-6 pb-10">
        <div className="space-y-2">
          <h1 className="text-[28px] leading-tight font-extrabold text-ink">Kamar kost dekat kampus UPN</h1>
          <p className="text-[15px] text-ink-2">
            Lihat foto, harga, fasilitas, dan status setiap kamar, lalu tanyakan langsung ke pengelola.
          </p>
        </div>
        <Suspense fallback={<CatalogLoading />}>
          <CatalogRooms />
        </Suspense>
        {/* popular-rooms: "Paling banyak ditanyakan" goes here (C1). */}
        {/* Location and contact, outside the rooms' boundary, so they stay
            when the list is empty or fails (R1.7). */}
        <Suspense fallback={null}>
          <CatalogContact />
        </Suspense>
        {/* model-service-chatbot: the chat widget goes here (C1). */}
      </main>
    </>
  );
}
