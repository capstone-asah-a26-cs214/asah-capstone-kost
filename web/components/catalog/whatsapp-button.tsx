"use client";

import { MessageIcon } from "@/components/ui/icons";
import { resolveStoredTrafficSource } from "@/lib/visit-attribution";

// The WhatsApp button of a room page (public-catalog R3.1 to R3.5, R3.7;
// project-foundation 15.12 to 15.14; business-indicators R2.6). A plain link
// to wa.me with the room message, so the chat opens without JavaScript and the
// visitor can still edit the message; kost-web sends nothing to WhatsApp (R3.3).
//
// A click also tells POST /api/whatsapp-clicks which room was asked about and
// the tab's promotion source (default "langsung"), with navigator.sendBeacon,
// which neither waits nor blocks the link (15.13). The call sits in try and
// the click is never prevented, so a missing or failing beacon still leaves
// the chat to open (R3.5, CP4). The route decides whether the click counts; a
// manager's click does not (15.5).

export const WHATSAPP_BUTTON_LABEL = "Tanya kamar ini lewat WhatsApp";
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
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-base font-bold text-surface hover:bg-accent-hover"
    >
      <MessageIcon className="h-5 w-5 shrink-0" />
      {WHATSAPP_BUTTON_LABEL}
    </a>
  );
}
