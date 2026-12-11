"use client";

import { MessageIcon } from "@/components/ui/icons";
import { resolveStoredTrafficSource } from "@/lib/visit-attribution";

// The WhatsApp button of a room page (public-catalog R3.1 to R3.5, R3.7;
// project-foundation 15.12 to 15.14; business-indicators R2.6;
// responsive-public R3, RP12; public-figma-v4 R14.4, R14.5: the blue filled
// button, the one filled button of the room page). A plain link to wa.me
// with the room message, so the chat opens without JavaScript and the
// visitor can still edit the message.

export const WHATSAPP_BUTTON_LABEL = "Tanya kamar ini lewat WhatsApp";
export const WHATSAPP_BUTTON_MOBILE_PREFIX = "Tanya lewat ";
export const WHATSAPP_BUTTON_MOBILE_TEXT = "WhatsApp";
export const WHATSAPP_BUTTON_MOBILE_LABEL = `${WHATSAPP_BUTTON_MOBILE_PREFIX}${WHATSAPP_BUTTON_MOBILE_TEXT}`;
export const WHATSAPP_CLICKS_PATH = "/api/whatsapp-clicks";

type Props = { url: string; roomCode: string };

export function WhatsappButton({ url, roomCode }: Props) {
  function recordClick() {
    try {
      const source = resolveStoredTrafficSource();
      navigator.sendBeacon?.(
        WHATSAPP_CLICKS_PATH,
        JSON.stringify({ room_code: roomCode, source }),
      );
    } catch {
      // The chat opens anyway; the click is just not counted (R3.5).
    }
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={recordClick}
      data-testid="whatsapp-button"
      className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-center text-[14px] leading-5 font-semibold text-surface transition-colors hover:bg-primary-strong md:px-5 lg:min-h-[52px] lg:w-full"
    >
      <MessageIcon className="h-5 w-5 shrink-0" />
      {/* Below 768 px only "WhatsApp" shows, so the price and the chatbot
          button fit at 360 px; the name stays "Tanya lewat WhatsApp". */}
      <span className="md:hidden">
        <span className="sr-only">{WHATSAPP_BUTTON_MOBILE_PREFIX}</span>
        {WHATSAPP_BUTTON_MOBILE_TEXT}
      </span>
      <span className="hidden md:inline">{WHATSAPP_BUTTON_LABEL}</span>
    </a>
  );
}
