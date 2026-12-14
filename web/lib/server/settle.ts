import "server-only";

import { SETTLED_FAILED, settledOk, type Settled } from "@/lib/settled";
import { AppError } from "./errors";

// Optional panel reads fail independently. Do not turn programming errors or
// access failures into missing data.
export async function settle<T>(read: () => Promise<T>): Promise<Settled<T>> {
  try {
    return settledOk(await read());
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") return SETTLED_FAILED;
    throw error;
  }
}
