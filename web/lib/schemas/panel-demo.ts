import { z } from "zod";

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

export function readDemo<T>(source: string, schema: z.ZodType<T>): T | null {
  try {
    const result = schema.safeParse(JSON.parse(source));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
