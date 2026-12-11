import { loadPublicRooms } from "@/lib/server/catalog-page";
import type { PublicRoom } from "@/lib/server/rooms";
import {
  AVAILABLE_ROOMS_NOTE,
  AVAILABLE_ROOMS_TITLE,
  availableRoomsFallback,
  SIMILAR_ROOMS_NOTE,
  SIMILAR_ROOMS_TITLE,
  similarRooms,
  wantsSimilarRooms,
} from "@/lib/similar-rooms";
import { RoomCard } from "./room-card";

// "Kamar lain yang mirip" under the page of an occupied or unconfirmed room
// (spec catalog-reach R4; design 6). A server component inside its own
// Suspense: the list of public rooms is read only for those two statuses
// (R4.7), through the request-scoped loader, once. When no room is similar,
// "Kamar yang masih tersedia" is shown instead (R4.8–R4.12, design 12.1).
// No room at all, or a failed read, renders nothing, and the rest of the
// page stays (R4.5, R4.6, R4.11).

export async function SimilarRoomsSection({ room }: { room: PublicRoom }) {
  if (!wantsSimilarRooms(room.status)) return null;
  let rooms: PublicRoom[];
  try {
    rooms = await loadPublicRooms();
  } catch {
    return null;
  }
  const similar = similarRooms(room, rooms);
  const kind = similar.length > 0 ? "similar" : "available";
  const shown = kind === "similar" ? similar : availableRoomsFallback(room, rooms);
  if (shown.length === 0) return null;
  const title = kind === "similar" ? SIMILAR_ROOMS_TITLE : AVAILABLE_ROOMS_TITLE;
  const note = kind === "similar" ? SIMILAR_ROOMS_NOTE : AVAILABLE_ROOMS_NOTE;
  return (
    <section
      aria-labelledby="similar-rooms-title"
      data-testid="similar-rooms"
      data-kind={kind}
      className="order-8 space-y-3 md:col-span-2 lg:order-none lg:col-span-12 lg:col-start-1"
    >
      <h2 id="similar-rooms-title" className="text-[18px] leading-[26px] font-semibold text-ink">
        {title}
      </h2>
      {/* public-figma-v4 R14.2 (design.md 6.5 [asumsi Task 11] (d)): the note
          as a light blue box, like Figma 25:260. */}
      <p className="rounded-2xl bg-primary-soft px-4 py-3 text-[13px] leading-5 text-primary-strong">{note}</p>
      {/* public-redesign R6.9: the same rows as the catalogue, one column. */}
      <ul className="grid gap-3">
        {shown.map((item) => (
          <li key={item.code} data-testid="similar-room" data-code={item.code} className="flex">
            <RoomCard room={item} eager={false} />
          </li>
        ))}
      </ul>
    </section>
  );
}
