import Link from "next/link";
import { CheckIcon } from "@/components/ui/icons";
import {
  POSTER_HEADLINE,
  POSTER_NO_REAL_ROOMS_NOTE,
  POSTER_PAGE_TITLE,
  POSTER_QR_CAPTION,
  POSTER_QR_MISSING_NOTE,
  PROMOTION_ROUTES,
} from "@/lib/room-promotion";
import { PrintButton } from "./print-button";

// /pengelola/poster (spec room-promotion R2; PR3 to PR6).
// High-contrast black-and-white A4 print layout with QR >= 8 cm (9 cm x 9 cm
// in @media print) pointing to <PUBLIC_BASE_URL>/?tersedia=1, factual
// highlights from real verified rooms only, kost address from KOST_ADDRESS,
// and never any room count or price that could go stale.

type Props = {
  kostName: string;
  address: string;
  availableUrl: string;
  qrDataUri: string | null;
  highlights: readonly string[];
};

export const LABELS_LINK_TEXT = "Label QR per kamar";

export function PosterView({ kostName, address, availableUrl, qrDataUri, highlights }: Props) {
  const trimmedAddress = address.trim();

  return (
    <section aria-labelledby="poster-page-title" className="space-y-5 print:space-y-0">
      <div className="space-y-3 print:hidden">
        <div className="space-y-1">
          <h1 id="poster-page-title" className="text-[26px] leading-tight font-extrabold text-ink">
            {POSTER_PAGE_TITLE}
          </h1>
          <p className="text-sm text-ink-2">
            Siap dicetak pada kertas A4 hitam-putih agar tetap tajam saat difotokopi. Navigasi panel dan tombol ini
            otomatis disembunyikan saat dicetak.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <PrintButton />
          <Link
            href={PROMOTION_ROUTES.labels}
            className="inline-flex min-h-12 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink"
          >
            {LABELS_LINK_TEXT}
          </Link>
        </div>

        {highlights.length === 0 && (
          <p
            data-testid="poster-no-highlights-note"
            className="rounded-xl border border-card-line bg-surface p-3 text-sm text-ink-2"
          >
            {POSTER_NO_REAL_ROOMS_NOTE}
          </p>
        )}
      </div>

      <article
        data-testid="poster-sheet"
        aria-label={`Poster cetak ${kostName}`}
        className="rounded-2xl border-2 border-ink bg-surface p-5 text-ink print:rounded-none print:border-2 print:border-black print:bg-white print:p-8 print:text-black"
      >
        <h2
          data-testid="poster-kost-name"
          className="text-center text-3xl leading-tight font-extrabold print:text-5xl"
        >
          {kostName}
        </h2>

        <p
          data-testid="poster-headline"
          className="mt-4 border-y-2 border-ink py-3 text-center text-xl leading-snug font-extrabold print:mt-6 print:border-black print:py-4 print:text-3xl"
        >
          {POSTER_HEADLINE}
        </p>

        {highlights.length > 0 && (
          <ul
            data-testid="poster-highlights"
            className="mx-auto mt-5 max-w-md space-y-2 text-left text-base font-semibold print:mt-6 print:max-w-xl print:space-y-3 print:text-xl"
          >
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckIcon className="mt-1 h-5 w-5 shrink-0 print:h-6 print:w-6" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex flex-col items-center gap-3 print:mt-8 print:gap-4">
          {qrDataUri !== null ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              data-testid="poster-qr"
              src={qrDataUri}
              alt={`QR Code untuk ${availableUrl}`}
              className="h-56 w-56 max-w-full bg-surface print:h-[9cm] print:w-[9cm] print:max-w-none print:bg-white"
            />
          ) : (
            <p data-testid="poster-qr-missing" className="text-center text-sm font-semibold">
              {POSTER_QR_MISSING_NOTE}
            </p>
          )}

          <p className="text-center text-sm font-semibold print:text-lg">{POSTER_QR_CAPTION}</p>
          <p
            data-testid="poster-url"
            className="break-all text-center font-mono text-sm font-bold print:text-base"
          >
            {availableUrl}
          </p>
        </div>

        {trimmedAddress !== "" && (
          <div
            data-testid="poster-address"
            className="mt-6 border-t-2 border-ink pt-4 text-center print:mt-8 print:border-black print:pt-5"
          >
            <p className="text-xs font-bold tracking-wide uppercase print:text-sm">Alamat</p>
            <p className="mt-1 text-sm font-semibold print:text-lg">{trimmedAddress}</p>
          </div>
        )}
      </article>
    </section>
  );
}
