import { MessageIcon } from "@/components/ui/icons";
import { WHATSAPP_MISSING_NOTE, whatsappGeneralUrl } from "@/lib/whatsapp";

// The catalogue's general "Tanya pengelola" link (public-catalog R3.9): a
// plain link to wa.me with the general message, which the visitor can still
// edit and which is never sent by kost-web. It is not counted as a click,
// because "Paling banyak ditanyakan" counts per room, so this file sends no
// beacon and makes no request of its own. Without a number the link is left
// out and the note of C7 is shown instead (R3.6, R3.9).

export const ASK_MANAGER_LABEL = "Tanya pengelola";

// public-redesign R2.1: the yellow accent with ink text and an ink edge.
const ACCENT_CLASS =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-ink bg-accent px-5 text-base font-bold text-ink shadow-front transition-colors hover:bg-accent-hover";

// public-redesign R2.2a (owner, 10 December 2026): in the catalogue, from
// 1024 px, the button is outlined on white, so the accent button of the sign
// board stays the only accent fill of the desktop catalogue.
const CATALOG_CLASS = `${ACCENT_CLASS} lg:border-control-line lg:bg-surface lg:shadow-none lg:hover:border-ink lg:hover:bg-surface`;

type Props = { whatsappNumber: string | null; kostName: string; variant?: "catalog" | "faq" };

export function AskManagerLink({ whatsappNumber, kostName, variant = "faq" }: Props) {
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
      className={variant === "catalog" ? CATALOG_CLASS : ACCENT_CLASS}
    >
      <MessageIcon className="h-5 w-5 shrink-0" />
      {ASK_MANAGER_LABEL}
    </a>
  );
}
