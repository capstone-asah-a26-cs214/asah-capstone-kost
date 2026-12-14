import { z } from "zod";
import { containsPrivateContact } from "@/lib/private-contact";

export const MAX_QUERY_CHARS = 200;
export const MAX_CATALOG_BUDGET = 99_999_999;
export const INVALID_QUERY = "Tulis kebutuhan kamar dalam 1–200 karakter tanpa email atau nomor kontak.";
export const SEARCH_UNAVAILABLE = "Pencarian dengan kalimat belum tersedia. Gunakan saringan biasa.";
export const SEARCH_UNCLEAR =
  "Perjelas pilihan AC, kamar mandi, ketersediaan atau satu batas harga. Saringan sebelumnya tetap berlaku.";

export const catalogQuerySchema = z.strictObject({
  query: z.string().trim().min(1).refine((value) =>
    Array.from(value).length <= MAX_QUERY_CHARS && !containsPrivateContact(value)),
});

export const criteriaSchema = z.strictObject({
  status: z.enum(["parsed", "ambiguous", "out_of_scope"]),
  ac: z.boolean().nullable(),
  bathroom: z.enum(["inside", "outside"]).nullable(),
  price_limit: z.number().int().min(1).max(MAX_CATALOG_BUDGET).nullable(),
  operator: z.enum(["lt", "lte"]).nullable(),
  available_only: z.boolean(),
}).refine((value) => {
  if ((value.price_limit === null) !== (value.operator === null)) return false;
  const hasConstraint = value.ac !== null || value.bathroom !== null || value.price_limit !== null || value.available_only;
  return (value.status === "parsed") === hasConstraint;
});

export type CatalogCriteria = z.infer<typeof criteriaSchema>;
