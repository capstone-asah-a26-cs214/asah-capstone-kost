import { z } from "zod";
import { TRAFFIC_SOURCES } from "@/lib/traffic-source";
import { roomCodeSchema } from "./room";

// Body of POST /api/visits (docs/api-contract.md section 2.6; spec
// business-indicators R2.3, R2.5). Strict object rejects any unknown field
// (such as IP, user agent, or visitor ID).

export const trafficSourceSchema = z.enum(TRAFFIC_SOURCES);
export const visitPageSchema = z.enum(["katalog", "kamar", "biaya_dan_aturan"]);

export const visitFiltersSchema = z.strictObject({
  ac: z.boolean(),
  kmd: z.boolean(),
  rumah: z.boolean(),
  tersedia: z.boolean(),
});

export const visitInputSchema = z
  .strictObject({
    page: visitPageSchema,
    room_code: roomCodeSchema.optional(),
    source: trafficSourceSchema,
    filters: visitFiltersSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.page === "kamar" && !data.room_code) {
      ctx.addIssue({
        code: "custom",
        path: ["room_code"],
        message: "Kode kamar wajib diisi untuk halaman kamar.",
      });
    }
    if (data.page !== "kamar" && data.room_code !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["room_code"],
        message: "Halaman ini tidak memakai kode kamar.",
      });
    }
    if (data.page !== "katalog" && data.filters !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["filters"],
        message: "Halaman ini tidak memakai saringan katalog.",
      });
    }
  });

export type VisitInput = z.output<typeof visitInputSchema>;
export type VisitFiltersInput = z.output<typeof visitFiltersSchema>;
