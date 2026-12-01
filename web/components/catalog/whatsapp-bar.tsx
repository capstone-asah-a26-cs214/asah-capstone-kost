import type { ReactNode } from "react";
import { formatMonthlyPrice, formatRupiah, ROOM_STATUS_LABELS, shownStatus } from "@/lib/room-format";
import { WHATSAPP_MISSING_NOTE, whatsappRoomUrl } from "@/lib/whatsapp";
import { WhatsappButton } from "./whatsapp-button";

// The bar at the bottom of a room page (public-catalog R3.6, R3.10; C12;
// responsive-public R3.2–R3.4, RP4, RP12):
// - Mobile (< 768 px): sticky bottom bar with price + "Tanya lewat WhatsApp" +
//   editable message note.
// - Tablet (768-1023 px): sticky bottom bar with price + "per bulan · status" +
//   "Tanya kamar ini lewat WhatsApp" + editable message note.
// - Desktop (>= 1024 px): static inside the right sticky summary panel with the
//   52 px WhatsApp button, optional chatbot trigger, and editable message note.

export const MESSAGE_EDITABLE_NOTE = "Pesan bisa diubah sebelum dikirim.";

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
  const statusLabel = room.status ? ROOM_STATUS_LABELS[shownStatus(room.status)] : null;

  return (
    <div
      data-testid="whatsapp-bar"
      className={`sticky bottom-0 z-10 -mx-5 mt-1 border-t border-card-line bg-surface px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgb(0_0_0/0.06)] md:-mx-6 md:px-6 lg:static lg:mx-0 lg:mt-0 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none${className ? ` ${className}` : ""}`}
    >
      {url === null ? (
        <div className="space-y-2.5">
          <p data-testid="whatsapp-missing" className="py-2 text-center text-sm font-semibold text-ink-2">
            {WHATSAPP_MISSING_NOTE}
          </p>
          {desktopSecondarySlot && <div className="hidden lg:block">{desktopSecondarySlot}</div>}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-stretch lg:gap-2.5">
            {priceText !== null && (
              <div className="min-w-0 shrink-0 lg:hidden">
                <p className="text-base leading-tight font-extrabold text-accent md:text-lg">
                  {priceText}
                </p>
                {room.monthlyPrice !== null && (
                  <p className="text-[12px] text-ink-3">
                    <span className="md:hidden">per bulan</span>
                    <span className="hidden md:inline">
                      per bulan{statusLabel ? ` · ${statusLabel}` : ""}
                    </span>
                  </p>
                )}
              </div>
            )}
            <WhatsappButton url={url} roomCode={room.code} />
            {desktopSecondarySlot && <div className="hidden lg:block">{desktopSecondarySlot}</div>}
          </div>
          <p data-testid="message-editable" className="text-center text-[13px] text-ink-2">
            {MESSAGE_EDITABLE_NOTE}
          </p>
        </div>
      )}
    </div>
  );
}
