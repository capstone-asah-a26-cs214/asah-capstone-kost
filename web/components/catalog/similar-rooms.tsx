import { loadPublicRooms } from "@/lib/server/catalog-page";
import type { PublicRoom } from "@/lib/server/rooms";
import { SIMILAR_ROOMS_NOTE, SIMILAR_ROOMS_TITLE, similarRooms, wantsSimilarRooms } from "@/lib/similar-rooms";
import { RoomCard } from "./room-card";

// "Kamar lain yang mirip" under the page of an occupied or unconfirmed room
// (spec catalog-reach R4; design 6). A server component inside its own
// Suspense: the list of public rooms is read only for those two statuses
// (R4.7), through the request-scoped loader. No matching room, or a failed
// read, renders nothing, and the rest of the page stays (R4.5, R4.6).

export async function SimilarRoomsSection({ room }: { room: PublicRoom }) {
  if (!wantsSimilarRooms(room.status)) return null;
  let rooms: PublicRoom[];
  try {
    rooms = await loadPublicRooms();
  } catch {
    return null;
  }
  const similar = similarRooms(room, rooms);
  if (similar.length === 0) return null;
  return (
    <section
      aria-labelledby="similar-rooms-title"
      data-testid="similar-rooms"
      className="order-8 space-y-3 md:col-span-2 lg:order-none lg:col-span-12 lg:col-start-1"
    >
      <h2 id="similar-rooms-title" className="text-lg font-extrabold text-ink">
        {SIMILAR_ROOMS_TITLE}
      </h2>
      <p className="text-sm text-ink-2">{SIMILAR_ROOMS_NOTE}</p>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {similar.map((item) => (
          <li key={item.code} data-testid="similar-room" data-code={item.code}>
            <RoomCard room={item} eager={false} />
          </li>
        ))}
      </ul>
    </section>
  );
}
