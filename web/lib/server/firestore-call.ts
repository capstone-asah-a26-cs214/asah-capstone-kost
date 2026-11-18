import "server-only";

import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE, isFirestoreUnavailable } from "./errors";

// Deadlines for Firestore calls (requirement 6.21, owner decision of
// 18 November 2026). The Firestore client retries some failures for up to
// 10 minutes on its own (test note 11-m2), so every repository call goes
// through firestoreRead or firestoreWrite instead. The client's retry
// settings are left as they are.
//
// [turunan] T20: not measured yet; to be tuned after measuring on Cloud Run.
export const FIRESTORE_READ_TIMEOUT_MS = 10_000;
export const FIRESTORE_WRITE_TIMEOUT_MS = 15_000;

// Stopping the wait does not stop the call: the client may still finish it
// in the background. Writes that can be cut off this way must be safe to
// repeat (see createRoom and its request ID).
async function withDeadline<T>(operation: () => Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE)),
      timeoutMs,
    );
  });
  try {
    return await Promise.race([operation(), deadline]);
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (isFirestoreUnavailable(error)) {
      throw new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);
    }
    // Other errors, such as ALREADY_EXISTS, are for the caller to handle.
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function firestoreRead<T>(operation: () => Promise<T>): Promise<T> {
  return withDeadline(operation, FIRESTORE_READ_TIMEOUT_MS);
}

// Also used for transactions, which both read and write.
export function firestoreWrite<T>(operation: () => Promise<T>): Promise<T> {
  return withDeadline(operation, FIRESTORE_WRITE_TIMEOUT_MS);
}
