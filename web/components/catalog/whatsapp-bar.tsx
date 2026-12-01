import { WHATSAPP_MISSING_NOTE, whatsappRoomUrl } from "@/lib/whatsapp";
import { WhatsappButton } from "./whatsapp-button";

// The bar at the bottom of a room page (public-catalog R3.6, R3.10; C12):
// sticky, not fixed, so it stays at the bottom of the screen while the page
// scrolls and comes to rest under the last card at the end, where it covers
// nothing. White with a top line and the app's only shadow. It holds the
// WhatsApp button and the note that the message can still be changed, or,
// without a number, only the note of C7.

export const MESSAGE_EDITABLE_NOTE = "Pesan bisa diubah sebelum dikirim.";

type Props = {
  whatsappNumber: string | null;
  kostName: string;
  room: { code: string; roomType: string };
  publicBaseUrl: string;
  className?: string;
};

export function WhatsappBar({ whatsappNumber, kostName, room, publicBaseUrl, className }: Props) {
  const url = whatsappRoomUrl(whatsappNumber, kostName, room, publicBaseUrl);
  return (
    <div
      data-testid="whatsapp-bar"
      className={`sticky bottom-0 z-10 -mx-5 mt-1 border-t border-card-line bg-surface px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgb(0_0_0/0.06)] md:-mx-6 md:px-6 lg:static lg:mx-0 lg:mt-0 lg:border-t lg:border-card-line lg:bg-transparent lg:px-0 lg:pt-4 lg:pb-0 lg:shadow-none${className ? ` ${className}` : ""}`}
    >
      {url === null ? (
        <p data-testid="whatsapp-missing" className="py-2 text-center text-sm font-semibold text-ink-2">
          {WHATSAPP_MISSING_NOTE}
        </p>
      ) : (
        <div className="space-y-1.5">
          <WhatsappButton url={url} roomCode={room.code} />
          <p data-testid="message-editable" className="text-center text-[13px] text-ink-2">
            {MESSAGE_EDITABLE_NOTE}
          </p>
        </div>
      )}
    </div>
  );
}
