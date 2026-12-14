import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PromotionChannelInsights } from "@/components/indicators/promotion-channel-insights";
import { compareChannels, type ChannelInsights, type ReadyChannelPeriods } from "@/lib/promotion-channel-insights";

const periods: ReadyChannelPeriods = {
  state: "ready",
  previous: { start: "2027-01-04", end: "2027-01-31", days: 28 },
  recent: { start: "2027-02-01", end: "2027-02-28", days: 28 },
};
const render = (insights: ChannelInsights) => renderToStaticMarkup(createElement(PromotionChannelInsights, {
  insights, retryHref: "/pengelola/indikator?rumah=depan&ac=ya",
})).replace(/\u00a0/g, " ");

describe("PromotionChannelInsights (R1–R3)", () => {
  it("distinguishes an unset profile, an incomplete period and a failed read with a filtered retry", () => {
    const unset = render({ state: "unset" });
    expect(unset).toContain("Perbandingan belum tersedia");
    expect(unset).toContain('href="/pengelola/profil-kost"');
    const waiting = render({ state: "waiting", availableFrom: "2027-03-02" });
    expect(waiting).toContain("56 hari resmi");
    expect(waiting).toContain("2 Maret 2027 (WIB)");
    const failed = render({ state: "failed" });
    expect(failed).toContain('role="alert"');
    expect(failed).toContain("Muat ulang");
    expect(failed).toContain('href="/pengelola/indikator?rumah=depan&amp;ac=ya"');
    expect(failed).not.toContain("Buka profil kost");
    for (const html of [unset, waiting, failed]) {
      expect(html).not.toMatch(/<table|Belum ada aktivitas|bertambah|berkurang|pindai QR/);
    }
  });

  it("shows all four sources and one conditional QR check without inferring failure on empty days", () => {
    const html = render(compareChannels(periods, [], []));
    expect(html).toContain("Belum ada aktivitas tercatat pada kedua periode");
    expect(html.match(/Belum ada catatan untuk sumber ini/g)).toHaveLength(4);
    expect(html.match(/Jika poster sudah dipasang/g)).toHaveLength(1);
    expect(html.match(/>—<\/td>/g)).toHaveLength(8);
    expect(html).not.toMatch(/saluran serupa|Periksa foto|terbaik|gagal/);
  });

  it("renders dates, counts, ratios and changes next to their source, grouping the review advice", () => {
    const base = { sources: { bagikan: 4, langsung: 5, tautan: 1 }, rooms: {}, filters: {}, pages: {} };
    const html = render(compareChannels(periods, [
      { ...base, day: periods.previous.start },
      { ...base, day: periods.recent.end, sources: { ...base.sources, bagikan: 3, langsung: 8 } },
    ], [
      { day: periods.previous.start, bySource: { bagikan: 1, langsung: 1, tautan: 1 } },
      { day: periods.recent.end, bySource: { poster: 3, tautan: 2 } },
    ]));
    expect(html).toContain("4 Jan–31 Jan 2027 (28 hari, WIB)");
    expect(html).toContain("1 Feb–28 Feb 2027 (28 hari, WIB)");
    expect(html).toContain("Hari ini hanya masuk rekap 30 hari");
    expect(html).toContain("Saringan keterisian tidak mengubah");
    expect(html).toMatch(/Poster QR.*Klik WhatsApp.*>3<\/td>.*>—<\/td>.*Hari dengan catatan.*>1<\/td>/);
    expect(html).toContain("perlu catatan kunjungan di setiap periode");
    expect(html).toContain("Kunjungan berkurang 1. Klik WhatsApp berkurang 1.");
    expect(html).toContain("Kunjungan bertambah 3.");
    expect(html).toContain("Kunjungan tetap (selisih 0).");
    expect(html).toContain("Teks bagikan dan Langsung mencatat kunjungan tanpa klik WhatsApp");
    expect(html.match(/Periksa foto/g)).toHaveLength(1);
    expect(html).toContain("Tautan dibagikan pengunjung");
    expect(html).toContain("saluran serupa");
    expect(html).toContain("200%");
    for (const text of ["kunjungan nol", "JavaScript", "melebihi 100%", "WhatsApp dan Telegram", "penyewaan"]) {
      expect(html).toContain(text);
    }
  });
});
