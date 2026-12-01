"use client";

import Link from "next/link";
import { useState } from "react";
import { ROOMS_PAGE_PATH } from "@/components/rooms/room-list";
import { SIMULATED_SHORT_LABEL } from "@/lib/room-format";
import {
  CLEAR_SELECTED_ROOMS_LABEL,
  EMPTY_VERIFIED_LABELS_MESSAGE,
  LABELS_PAGE_TITLE,
  POSTER_QR_MISSING_NOTE,
  PROMOTION_ROUTES,
  SELECT_ALL_ROOMS_LABEL,
  SELECT_ONE_ROOM_MESSAGE,
} from "@/lib/room-promotion";
import { PrintButton } from "./print-button";

// /pengelola/poster/label (spec room-promotion R3; PR3, PR5, PR6).
// QR data URIs are generated on the server from PUBLIC_BASE_URL; this client
// component only manages which verified rooms are included in the A4 cut-line
// label grid when the manager clicks "Cetak / simpan PDF".

export type RoomLabelItem = {
  code: string;
  roomType: string;
  url: string;
  qrDataUri: string | null;
  isSimulated: boolean;
};

type Props = {
  kostName: string;
  items: readonly RoomLabelItem[];
};

export const BACK_TO_POSTER_TEXT = "Kembali ke poster A4";

export function RoomQrLabels({ kostName, items }: Props) {
  const [selectedCodes, setSelectedCodes] = useState<string[]>(() => items.map((item) => item.code));

  const selectedSet = new Set(selectedCodes);
  const selectedItems = items.filter((item) => selectedSet.has(item.code));

  function toggleCode(code: string) {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
  }

  return (
    <section aria-labelledby="labels-page-title" className="space-y-5 print:space-y-0">
      <div className="space-y-3 print:hidden">
        <div className="space-y-1">
          <h1 id="labels-page-title" className="text-[26px] leading-tight font-extrabold text-ink">
            {LABELS_PAGE_TITLE}
          </h1>
          <p className="text-sm text-ink-2">
            Pilih kamar terverifikasi yang ingin dicetak label QR-nya. Beberapa label disusun per halaman A4 dengan
            garis potong.
          </p>
        </div>

        <Link
          href={PROMOTION_ROUTES.poster}
          className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink"
        >
          {BACK_TO_POSTER_TEXT}
        </Link>
      </div>

      {items.length === 0 ? (
        <div
          data-testid="labels-empty"
          className="space-y-3 rounded-2xl border border-card-line bg-surface p-4 text-ink"
        >
          <p className="text-base font-bold">{EMPTY_VERIFIED_LABELS_MESSAGE}</p>
          <p className="text-sm text-ink-2">
            Verifikasi kamar terlebih dahulu agar halaman publik dan QR-nya siap dicetak.
          </p>
          <Link
            href={ROOMS_PAGE_PATH}
            className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-4 text-base font-semibold text-ink"
          >
            Kelola kamar
          </Link>
        </div>
      ) : (
        <>
          <div className="space-y-3 rounded-2xl border border-card-line bg-surface p-4 print:hidden">
            <p data-testid="labels-selected-count" className="text-sm font-semibold text-ink-2">
              Dipilih {selectedItems.length} dari {items.length} kamar.
            </p>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCodes(items.map((item) => item.code))}
                className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-3 text-sm font-semibold text-ink"
              >
                {SELECT_ALL_ROOMS_LABEL}
              </button>
              <button
                type="button"
                onClick={() => setSelectedCodes([])}
                className="inline-flex min-h-11 items-center rounded-xl border border-control-line bg-surface px-3 text-sm font-semibold text-ink"
              >
                {CLEAR_SELECTED_ROOMS_LABEL}
              </button>
            </div>

            <fieldset className="space-y-1">
              <legend className="text-[13px] font-semibold text-ink-2">Pilih kamar yang dicetak</legend>
              {items.map((item) => (
                <label
                  key={item.code}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm text-ink"
                >
                  <input
                    type="checkbox"
                    checked={selectedSet.has(item.code)}
                    onChange={() => toggleCode(item.code)}
                    className="h-5 w-5 shrink-0 accent-accent"
                  />
                  <span className="font-semibold">
                    {item.code} — {item.roomType}
                  </span>
                  {item.isSimulated && (
                    <span className="rounded-full bg-simulated-bg px-2 py-0.5 text-xs font-semibold text-simulated-ink">
                      {SIMULATED_SHORT_LABEL}
                    </span>
                  )}
                </label>
              ))}
            </fieldset>

            <PrintButton disabled={selectedItems.length === 0} />
          </div>

          {selectedItems.length === 0 ? (
            <p
              data-testid="labels-none-selected"
              className="rounded-2xl border border-card-line bg-surface p-4 text-sm font-semibold text-ink print:hidden"
            >
              {SELECT_ONE_ROOM_MESSAGE}
            </p>
          ) : (
            <div
              data-testid="label-sheet"
              className="grid grid-cols-1 gap-3 print:grid-cols-2 print:gap-0"
            >
              {selectedItems.map((item) => (
                <article
                  key={item.code}
                  data-testid="room-label"
                  data-code={item.code}
                  className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-ink bg-surface p-4 text-center text-ink break-inside-avoid print:rounded-none print:border-black print:bg-white print:p-4 print:text-black"
                >
                  <p className="text-xs font-bold tracking-wide uppercase">{kostName}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <h2 className="text-2xl leading-none font-extrabold print:text-3xl">{item.code}</h2>
                    {item.isSimulated && (
                      <span className="rounded-full border border-ink px-2 py-0.5 text-xs font-bold print:border-black">
                        {SIMULATED_SHORT_LABEL}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold">{item.roomType}</p>

                  {item.qrDataUri !== null ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      data-testid="room-label-qr"
                      src={item.qrDataUri}
                      alt={`QR Code untuk ${item.url}`}
                      className="h-36 w-36 bg-surface print:h-[3.6cm] print:w-[3.6cm] print:bg-white"
                    />
                  ) : (
                    <p className="text-xs font-semibold">{POSTER_QR_MISSING_NOTE}</p>
                  )}

                  <p data-testid="room-label-url" className="break-all font-mono text-xs font-semibold">
                    {item.url}
                  </p>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
