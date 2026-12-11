import { MessageIcon } from "@/components/ui/icons";
import { WHATSAPP_MISSING_NOTE, whatsappGeneralUrl } from "@/lib/whatsapp";
import { publicButtonClass } from "./public-button";

// The catalogue's general "Tanya pengelola" link (public-catalog R3.9): a
// plain link to wa.me with the general message, which the visitor can still
// edit and which is never sent by kost-web. It is not counted as a click,
// because "Paling banyak ditanyakan" counts per room, so this file sends no
// beacon and makes no request of its own. Without a number the link is left
// out and the note of C7 is shown instead (R3.6, R3.9).

export const ASK_MANAGER_LABEL = "Tanya pengelola";

// public-figma-v4 Task 15 (Figma 66:283; design.md 9.2 (f)) replaced the
// yellow accent of public-redesign R2.1: the blue Biru button of size lg.
const BUTTON_CLASS = publicButtonClass({ variant: "primary", size: "lg" });

// public-figma-v4 Task 10 removed the catalogue's ask block and with it the
// "catalog" variant (outlined from 1024 px, public-redesign R2.2a); the FAQ
// page is the one user left.

type Props = { whatsappNumber: string | null; kostName: string };

export function AskManagerLink({ whatsappNumber, kostName }: Props) {
  const url = whatsappGeneralUrl(whatsappNumber, kostName);
  if (url === null) {
    return (
      <p data-testid="whatsapp-missing" className="text-sm font-bold text-ink-2">
        {WHATSAPP_MISSING_NOTE}
      </p>
    );
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="ask-manager-link"
      className={BUTTON_CLASS}
    >
      <MessageIcon className="h-5 w-5 shrink-0" />
      {ASK_MANAGER_LABEL}
    </a>
  );
}
