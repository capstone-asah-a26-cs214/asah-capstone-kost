import { z } from "zod";
import { addWibDaysTo } from "@/lib/business-indicators";
import { TRAFFIC_SOURCES } from "@/lib/traffic-source";

export const DEMO_LABEL = "SIMULASI — bukan data usaha Kost Umik Susi";
export const demoMetadata = {
  is_simulated: z.literal(true),
  label: z.literal(DEMO_LABEL),
  seed: z.literal(42),
};

export const ownerDemoSchema = z.strictObject({
  ...demoMetadata,
  start: z.literal("2026-11-01"),
  end: z.literal("2026-11-30"),
  pending: z.int().min(1).max(3),
  available: z.int().min(2).max(5),
  unanswered: z.int().min(3).max(9),
});

const dailyCounts = z.record(z.enum(TRAFFIC_SOURCES), z.int().min(0).max(100));
export const channelDemoSchema = z.strictObject({
  ...demoMetadata,
  records: z.array(z.strictObject({
    is_simulated: z.literal(true),
    day: z.string(),
    visits: dailyCounts,
    clicks: dailyCounts,
  })).length(56).refine((rows) =>
    rows.every((row, i) => row.day === addWibDaysTo("2026-10-06", i)),
  ),
});

export function readDemo<T>(source: string, schema: z.ZodType<T>): T | null {
  try {
    const result = schema.safeParse(JSON.parse(source));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
