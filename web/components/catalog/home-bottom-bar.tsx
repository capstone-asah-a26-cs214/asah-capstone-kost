import { MessageIcon } from "@/components/ui/icons";
import { formatRupiah } from "@/lib/room-format";
import { WHATSAPP_MISSING_NOTE, whatsappGeneralUrl } from "@/lib/whatsapp";
import { ASK_MANAGER_LABEL } from "./ask-manager-link";
import { publicButtonClass } from "./public-button";

// public-figma-v4 R6.3, R6.5 (design.md 6.2 Bilah bawah HP, Task 10 [asumsi]
// (a) to (e); FV12): the sticky bottom bar of the home page below 768 px. It
// holds the starting price of the banner ("Mulai dari", price, "/bln"; left
// out when no price can be computed, R6.5) and the blue "Tanya pengelola"
// button with the general message (whatsappGeneralUrl), the one filled
// button of the phone screen (design.md 5). Without a WhatsApp number the
// note of C7 takes the place of the button (owner, 11 December 2026). The
// bar carries data-sticky-bar, so the chat launcher sits above it.

export const HOME_BAR_PRICE_LABEL = "Mulai dari";
export const HOME_BAR_PRICE_UNIT = "/bln";

type Props = { startingPrice: number | null; whatsappNumber: string | null; kostName: string };

export function HomeBottomBar({ startingPrice, whatsappNumber, kostName }: Props) {
  const url = whatsappGeneralUrl(whatsappNumber, kostName);
  return (
    <div
      data-testid="home-bottom-bar"
      data-sticky-bar=""
      className="fixed inset-x-0 bottom-0 z-30 rounded-t-[20px] bg-surface px-5 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(38,69,153,0.12)] md:hidden print:hidden"
    >
      <div className="mx-auto flex max-w-[480px] items-center justify-between gap-3">
        {startingPrice !== null && (
          <p data-testid="home-bar-price" className="min-w-0 shrink-0">
            <span className="block text-[12px] leading-4 text-ink-3">{HOME_BAR_PRICE_LABEL}</span>
            <span className="text-[18px] leading-6 font-bold whitespace-nowrap text-primary tabular-nums">
              {formatRupiah(startingPrice)}
              <span className="text-[12px] leading-4 font-normal text-ink-3">{HOME_BAR_PRICE_UNIT}</span>
            </span>
          </p>
        )}
        {url === null ? (
          <p
            data-testid="whatsapp-missing"
            className={`min-w-0 flex-1 py-2 text-[13px] leading-5 font-semibold text-ink-2 ${startingPrice !== null ? "text-right" : "text-center"}`}
          >
            {WHATSAPP_MISSING_NOTE}
          </p>
        ) : (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="home-bar-ask-link"
            className={`${publicButtonClass({ variant: "primary", size: "lg" })} min-w-0 flex-1`}
          >
            <MessageIcon className="h-5 w-5 shrink-0" />
            {ASK_MANAGER_LABEL}
          </a>
        )}
      </div>
    </div>
  );
}
