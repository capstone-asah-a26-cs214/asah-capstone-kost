import { ShareIcon } from "@/components/ui/icons";
import { PanelTitle } from "./panel-title";
import { QrCode } from "./qr-code";
import { ShareLink } from "./share-link";

// The compact share card of a room page (public-catalog R4.1 to R4.4, R4.6;
// responsive-public R3): QR Code (80 px mobile, 88 px tablet/desktop) and
// copyable link of PUBLIC_BASE_URL/kamar/{code}?dari=tautan. Its title has the
// share pictogram, like "Bagikan katalog" (public-redesign R7.8, Task 11a).

export const SHARE_ROOM_TITLE = "Bagikan kamar ini";
export const SHARE_ROOM_LINK_LABEL = "Tautan kamar ini";
// public-figma-v4 R14.1: the round "Bagikan" button on the photo leads here.
export const SHARE_ROOM_ANCHOR = "bagikan";

export function ShareRoom({ url, className }: { url: string; className?: string }) {
  return (
    <section
      id={SHARE_ROOM_ANCHOR}
      aria-labelledby="share-room-title"
      data-testid="share-room"
      className={`space-y-3 rounded-[20px] bg-surface p-5 shadow-card${className ? ` ${className}` : ""}`}
    >
      <PanelTitle id="share-room-title" icon={<ShareIcon className="h-5 w-5" />}>
        {SHARE_ROOM_TITLE}
      </PanelTitle>
      <div className="flex flex-wrap items-start gap-3 lg:flex-col">
        {/* public-figma-v4 Task 14 (Figma 65:303): from 1024 px a 160 px QR
            box with a light edge, above the link. */}
        <QrCode
          url={url}
          imageClassName="h-20 w-20 shrink-0 md:h-[88px] md:w-[88px] lg:h-40 lg:w-40 lg:rounded-xl lg:border lg:border-card-line lg:p-3"
        />
        <div className="min-w-[10rem] flex-1 lg:w-full lg:flex-none">
          <ShareLink url={url} label={SHARE_ROOM_LINK_LABEL} />
        </div>
      </div>
    </section>
  );
}
