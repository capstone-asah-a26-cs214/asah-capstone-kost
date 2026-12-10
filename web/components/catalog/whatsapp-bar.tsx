import type { ReactNode } from "react";
import { formatMonthlyPrice, formatRupiah, ROOM_STATUS_LABELS, shownStatus } from "@/lib/room-format";
import { WHATSAPP_MISSING_NOTE, whatsappRoomUrl } from "@/lib/whatsapp";
import { WhatsappButton } from "./whatsapp-button";

// The bar at the bottom of a room page (public-catalog R3.6; C12;
// responsive-public R3.2–R3.4, RP4, RP12; public-redesign R7.3, R7.4):
// - Below 1024 px: a navy (`sign`) bar stuck to the bottom of the screen, with
//   the price in white, "per bulan, {status}" in `sign-ink-2`, and the one
//   yellow accent button ("Tanya lewat WhatsApp" on a phone, "Tanya kamar ini
//   lewat WhatsApp" from 768 px).
// - From 1024 px: static at the foot of the navy room board in the sticky
//   right column, with the 52 px WhatsApp button and the optional outlined
//   chatbot button. The board itself is navy there, so the bar is transparent.
// The bar is always on navy, so it carries `.on-sign` (white focus ring) and
// only light text. The editable-message note (R3.10) was revoked by the repo
// owner on 3 December 2026; the message itself stays editable and is never
// sent (R3.3).

type Props = {
  whatsappNumber: string | null;
  kostName: string;
  room: {
    code: string;
    roomType: string;
    monthlyPrice?: number | null;
    status?: string;
  };
  publicBaseUrl: string;
  desktopSecondarySlot?: ReactNode;
  className?: string;
};

export function WhatsappBar({
  whatsappNumber,
  kostName,
  room,
  publicBaseUrl,
  desktopSecondarySlot,
  className,
}: Props) {
  const url = whatsappRoomUrl(whatsappNumber, kostName, room, publicBaseUrl);
  const priceText =
    room.monthlyPrice === undefined
      ? null
      : room.monthlyPrice === null
        ? formatMonthlyPrice(null)
        : formatRupiah(room.monthlyPrice);
  const statusLabel = room.status ? ROOM_STATUS_LABELS[shownStatus(room.status)].toLowerCase() : null;

  return (
    <div
      data-testid="whatsapp-bar"
      data-sticky-bar=""
      className={`on-sign sticky bottom-0 z-10 -mx-5 mt-1 bg-sign px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgb(0_0_0/0.12)] md:-mx-6 md:px-6 lg:static lg:mx-0 lg:mt-0 lg:bg-transparent lg:p-0 lg:shadow-none${className ? ` ${className}` : ""}`}
    >
      {url === null ? (
        <div className="space-y-2.5">
          <p data-testid="whatsapp-missing" className="py-2 text-center text-sm font-bold text-sign-ink-2">
            {WHATSAPP_MISSING_NOTE}
          </p>
          {desktopSecondarySlot && <div className="hidden lg:block">{desktopSecondarySlot}</div>}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-stretch lg:gap-2.5">
          {priceText !== null && (
            <div className="min-w-0 flex-1 lg:hidden">
              <p className="text-base leading-tight font-bold text-surface tabular-nums md:text-lg">{priceText}</p>
              {(room.monthlyPrice !== null || statusLabel) && (
                <p data-testid="whatsapp-bar-note" className="text-[13px] leading-snug text-sign-ink-2">
                  {[room.monthlyPrice !== null ? "per bulan" : null, statusLabel].filter(Boolean).join(", ")}
                </p>
              )}
            </div>
          )}
          <WhatsappButton url={url} roomCode={room.code} />
          {desktopSecondarySlot && <div className="hidden lg:block">{desktopSecondarySlot}</div>}
        </div>
      )}
    </div>
  );
}
