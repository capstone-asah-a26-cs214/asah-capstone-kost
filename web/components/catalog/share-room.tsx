import { QrCode } from "./qr-code";
import { ShareLink } from "./share-link";

// The share card of a room page (public-catalog R4.1 to R4.4, R4.6): the QR
// Code and the copyable link of the room's public URL. The URL is built on
// the server from PUBLIC_BASE_URL, read at request time, and the room code,
// so it never points to /pengelola (CP3). Laid out like the "Bagikan katalog"
// card: the QR Code with its caption as the only sentence, and the link with
// "Salin tautan" beside it, stacked when both do not fit (C13, C19).

// [turunan C22] Text of the card.
export const SHARE_ROOM_TITLE = "Bagikan kamar ini";
export const SHARE_ROOM_LINK_LABEL = "Tautan kamar ini";

export function ShareRoom({ url, className }: { url: string; className?: string }) {
  return (
    <section
      aria-labelledby="share-room-title"
      data-testid="share-room"
      className={`space-y-3 rounded-2xl border border-card-line bg-surface p-4${className ? ` ${className}` : ""}`}
    >
      <h2 id="share-room-title" className="text-lg font-extrabold text-ink">
        {SHARE_ROOM_TITLE}
      </h2>
      <div className="flex flex-wrap items-start gap-4">
        <QrCode url={url} />
        <div className="min-w-[12rem] flex-1">
          <ShareLink url={url} label={SHARE_ROOM_LINK_LABEL} />
        </div>
      </div>
    </section>
  );
}
