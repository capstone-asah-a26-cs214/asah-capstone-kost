"use client";

import { MessageIcon } from "@/components/ui/icons";
import { resolveStoredTrafficSource } from "@/lib/visit-attribution";

// The WhatsApp button of a room page (public-catalog R3.1 to R3.5, R3.7;
// project-foundation 15.12 to 15.14; business-indicators R2.6;
// responsive-public R3, RP12; public-redesign R7.3, R7.4: the yellow accent
// with an ink edge, always on the navy bar or board). A plain link to wa.me with the room message, so
// the chat opens without JavaScript and the visitor can still edit the message.

export const WHATSAPP_BUTTON_LABEL = "Tanya kamar ini lewat WhatsApp";
export const WHATSAPP_BUTTON_MOBILE_LABEL = "Tanya lewat WhatsApp";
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
      className="flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-md border-2 border-ink bg-accent px-4 py-3 text-center text-sm font-bold text-ink shadow-front transition-colors hover:bg-accent-hover md:px-5 md:text-base lg:min-h-[52px] lg:w-full"
    >
      <MessageIcon className="h-5 w-5 shrink-0" />
      <span className="md:hidden">{WHATSAPP_BUTTON_MOBILE_LABEL}</span>
      <span className="hidden md:inline">{WHATSAPP_BUTTON_LABEL}</span>
    </a>
  );
}
