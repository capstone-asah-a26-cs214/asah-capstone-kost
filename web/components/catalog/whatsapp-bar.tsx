import type { ReactNode } from "react";
import { formatMonthlyPrice, formatRupiah, ROOM_STATUS_LABELS, shownStatus } from "@/lib/room-format";
import { WHATSAPP_MISSING_NOTE, whatsappRoomUrl } from "@/lib/whatsapp";
import { WhatsappButton } from "./whatsapp-button";

// The bar at the bottom of a room page (public-catalog R3.6; C12;
// responsive-public R3.2–R3.4, RP4, RP12; public-figma-v4 R14.4, R14.5,
// design.md 6.5 [asumsi Task 11] (i); Figma 25:267):
// - Below 1024 px: a white bar stuck to the bottom of the screen (sticky, never
//   fixed, so it covers nothing at the end), rounded on top with a soft shadow
//   above, with the price in blue and "per bulan, {status}" (the status is said
//   for screen readers too), the soft 48 px chatbot button (only with ML and
//   JavaScript), and the one blue WhatsApp button.
// - From 1024 px: static (`lg:static lg:z-auto`) at the foot of the white room
//   card in the right column, with the 52 px WhatsApp button and the outlined
//   chatbot button. Clearing `z-20` with `lg:z-auto` stops this flex item in
//   `room-summary-panel` from forming a stacking context that paints over the
//   sticky header while scrolling.
// The data-sticky-bar attribute lets the chat widget measure the bar. The
// editable-message note (R3.10) was revoked by the repo owner on 3 December
// 2026; the message itself stays editable and is never sent (R3.3).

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
  compactSecondarySlot?: ReactNode;
  desktopSecondarySlot?: ReactNode;
  className?: string;
};

export function WhatsappBar({
  whatsappNumber,
  kostName,
  room,
  publicBaseUrl,
  compactSecondarySlot,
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
  const compact = compactSecondarySlot ? <div className="flex shrink-0 lg:hidden">{compactSecondarySlot}</div> : null;
  const desktop = desktopSecondarySlot ? <div className="hidden lg:block">{desktopSecondarySlot}</div> : null;

  return (
    <div
      data-testid="whatsapp-bar"
      data-sticky-bar=""
      className={[
        "sticky bottom-0 z-20 -mx-5 mt-1 rounded-t-[20px] bg-surface px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(38,69,153,0.12)] md:-mx-6 md:px-6 lg:static lg:z-auto lg:mx-0 lg:mt-0 lg:rounded-none lg:bg-transparent lg:p-0 lg:shadow-none",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {url === null ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-3">
            <p data-testid="whatsapp-missing" className="min-w-0 flex-1 py-2 text-center text-sm font-semibold text-ink-2">
              {WHATSAPP_MISSING_NOTE}
            </p>
            {compact}
          </div>
          {desktop}
        </div>
      ) : (
        <div className="flex items-center gap-2 lg:flex-col lg:items-stretch lg:gap-2.5">
          {priceText !== null && (
            <div className="min-w-0 flex-1 lg:hidden">
              <p
                data-testid="whatsapp-bar-price"
                className={
                  room.monthlyPrice === null
                    ? "text-[14px] leading-5 font-semibold text-ink-2"
                    : "text-[18px] leading-6 font-bold whitespace-nowrap text-primary tabular-nums"
                }
              >
                {priceText}
              </p>
              {(room.monthlyPrice !== null || statusLabel) && (
                <p data-testid="whatsapp-bar-note" className="text-[12px] leading-4 text-ink-3">
                  {[room.monthlyPrice !== null ? "per bulan" : null, statusLabel].filter(Boolean).join(", ")}
                </p>
              )}
            </div>
          )}
          {compact}
          <WhatsappButton url={url} roomCode={room.code} />
          {desktop}
        </div>
      )}
    </div>
  );
}
