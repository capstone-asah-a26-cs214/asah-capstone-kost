import { formatRupiah } from "@/lib/room-format";
import { getPriceContext } from "@/lib/server/price-context";
import type { AdminRoom } from "@/lib/server/rooms";

const areaLabel = (value: number) =>
  `${value.toLocaleString("id-ID", { maximumFractionDigits: 4 })} m²`;

function position(value: number, band: { p25: number; p75: number }) {
  if (value < band.p25) return "di bawah";
  if (value > band.p75) return "di atas";
  return "di dalam";
}

export function RoomPriceContext({ room, district }: { room: AdminRoom; district: string | null }) {
  const context = getPriceContext(room, district);
  if (!context.market) {
    return <p data-testid="price-context-note" className="text-sm text-ink-2">{context.reason}</p>;
  }
  const { saved, market } = context;
  const date = new Date(context.date).toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "UTC" });
  const rows = [
    ["Sewa per bulan", "monthly", formatRupiah],
    ["Luas kamar", "area", areaLabel],
    ["Sewa per m² per bulan", "perM2", formatRupiah],
  ] as const;
  const total = position(saved.monthly, market.monthly);
  const unit = position(saved.perM2, market.perM2);

  return (
    <section
      aria-labelledby="price-context-heading"
      data-testid="price-context"
      className="space-y-3 border-t border-card-line pt-4 text-sm text-ink-2"
    >
      <div className="space-y-1">
        <h3 id="price-context-heading" className="text-base font-semibold text-ink">Pembanding kamar tersimpan</h3>
        <p className="font-semibold text-ink">
          {context.district} · {market.hasAc ? "AC" : "Non-AC"} · {market.privateBathroom
            ? "Kamar mandi dalam" : "Kamar mandi luar atau lainnya"}
        </p>
        <p>{market.count} iklan pada {date} · {market.sized} mencantumkan ukuran</p>
      </div>
      <p className="rounded-xl bg-primary-soft p-3 text-primary-strong">
        Sewa bulanan ada {total} rentang tengah iklan. Setelah dihitung per m², sewa ada {unit} rentang tengah.
        {" "}Periksa luas dan fasilitas sebelum meninjau harga resmi.
      </p>
      <dl className="divide-y divide-card-line">
        {rows.map(([label, key, format]) => (
          <div key={key} className="space-y-1 py-2 tabular-nums">
            <dt className="font-semibold text-ink">{label}</dt>
            <dd className="flex flex-wrap justify-between gap-x-2">
              <span>Kamar ini</span><strong className="text-ink">{format(saved[key])}</strong>
            </dd>
            <dd className="flex flex-wrap justify-between gap-x-2">
              <span>Median iklan</span><span>{format(market[key].median)}</span>
            </dd>
            <dd className="flex flex-wrap justify-between gap-x-2">
              <span>P25–P75</span><span>{format(market[key].p25)} – {format(market[key].p75)}</span>
            </dd>
          </div>
        ))}
      </dl>
      <div className="space-y-1 text-xs leading-5">
        <p>
          P25–P75 mencakup separuh tengah harga atau luas yang diiklankan. Harga transaksi bisa berbeda.
          Kisaran model memakai rata-rata galat persentase saat validasi silang (CV MAPE).
          Keduanya tidak menjamin harga sewa.
        </p>
        <p>
          Hanya AC dan kamar mandi dalam yang dipakai untuk memilih segmen. Simulasi fasilitas tidak mengubah pembanding.
          {context.hasFreeText && " Fasilitas yang ditulis sendiri belum dipetakan. Periksa kembali pilihan fasilitas."}
        </p>
      </div>
    </section>
  );
}
