import "server-only";

import { AppError } from "./errors";

// Runs one call to an outside service with a deadline of its own. Used by
// firestore-call.ts (6.21) and storage.ts (5.9), whose client libraries retry
// some failures for minutes on their own.
//
// Stopping the wait does not stop the call: the library may still finish it
// in the background. Writes that can be cut off this way must be safe to
// repeat.
//
// - `onTimeout` builds the error thrown when the deadline passes.
// - `mapError` turns a library error into an AppError, or returns null to
//   let the error through unchanged for the caller to handle.
// - An AppError thrown by the operation itself always passes through.
export async function withDeadline<T>(
  operation: () => Promise<T>,
  timeoutMs: number,
  onTimeout: () => AppError,
  mapError: (error: unknown) => AppError | null,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(onTimeout()), timeoutMs);
  });
  try {
    return await Promise.race([operation(), deadline]);
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw mapError(error) ?? error;
  } finally {
    clearTimeout(timer);
  }
}
