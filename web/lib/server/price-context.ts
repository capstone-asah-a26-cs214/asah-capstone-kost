import "server-only";

import { z } from "zod";
import { isSimulatedRoom } from "@/lib/room-format";
import type { AdminRoom } from "./rooms";
import snapshot from "./price-context.json";

function quartiles(value: z.ZodNumber) {
  return z.strictObject({ p25: value, median: value, p75: value })
    .refine(({ p25, median, p75 }) => p25 <= median && median <= p75);
}

const rupiah = z.number().int().positive();
const segment = z.strictObject({
  hasAc: z.boolean(),
  privateBathroom: z.boolean(),
  count: z.number().int().min(10),
  sized: z.number().int().min(10),
  monthly: quartiles(rupiah),
  area: quartiles(z.number().positive()),
  perM2: quartiles(rupiah),
}).refine(({ sized, count }) => sized <= count);

const study = z.strictObject({
  district: z.literal("Rungkut"),
  marketDate: z.literal("2026-11-12"),
  segments: z.array(z.unknown()).max(4),
});

type SavedRoom = Pick<AdminRoom,
  "roomLengthM" | "roomWidthM" | "monthlyPrice" | "facilities" | "hasAc" |
  "otherFacilities" | "dataSource" | "statusSource"
>;

const noSample = "Pembanding membutuhkan sedikitnya 10 iklan dengan ukuran yang valid di segmen ini.";

export function getPriceContext(room: SavedRoom, district: string | null, source: unknown = snapshot) {
  if (isSimulatedRoom(room)) return { reason: "Pembanding iklan tidak digunakan untuk kamar simulasi." };
  const { roomLengthM: length, roomWidthM: width, monthlyPrice: monthly } = room;
  if (!length || !width || length <= 0 || width <= 0 || !Number.isFinite(length * width)) {
    return { reason: "Lengkapi panjang dan lebar kamar untuk membandingkan harga per m²." };
  }
  if (monthly === null || !Number.isSafeInteger(monthly) || monthly <= 0) {
    return { reason: "Isi harga resmi bulanan sebelum membandingkan kamar." };
  }
  if (!district) return { reason: "Wilayah pembanding belum bisa dipastikan." };
  const parsed = study.safeParse(source);
  if (!parsed.success) return { reason: "Data pembanding belum tersedia." };
  if (parsed.data.district.toLowerCase() !== district.trim().toLowerCase()) {
    return { reason: "Belum tersedia pembanding untuk kecamatan ini." };
  }

  const privateBathroom = room.facilities.includes("private_bathroom");
  const matches = parsed.data.segments.filter((raw) => {
    const item = raw as Partial<z.infer<typeof segment>> | null;
    return item?.hasAc === room.hasAc && item?.privateBathroom === privateBathroom;
  });
  if (matches.length !== 1) return { reason: noSample };
  const selected = segment.safeParse(matches[0]);
  if (!selected.success) return { reason: noSample };
  const area = Number((length * width).toFixed(4));
  const perM2 = Math.round(monthly / area);
  if (!Number.isSafeInteger(perM2) || perM2 <= 0) return { reason: "Periksa kembali ukuran kamar." };
  return {
    district: parsed.data.district,
    date: parsed.data.marketDate,
    market: selected.data,
    saved: { monthly, area, perM2 },
    hasFreeText: room.otherFacilities.length > 0,
  };
}
