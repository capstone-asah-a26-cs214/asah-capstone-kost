import "server-only";

import { withDeadline } from "./deadline";
import { AppError, FIRESTORE_UNAVAILABLE_MESSAGE, isFirestoreAborted, isFirestoreUnavailable } from "./errors";

// Deadlines for Firestore calls (requirement 6.21, owner decision of
// 18 November 2026). The Firestore client retries some failures for up to
// 10 minutes on its own (test note 11-m2), so every repository call goes
// through firestoreRead or firestoreWrite instead. The client's retry
// settings are left as they are.
//
// [turunan] T20: not measured yet; to be tuned after measuring on Cloud Run.
export const FIRESTORE_READ_TIMEOUT_MS = 10_000;
export const FIRESTORE_WRITE_TIMEOUT_MS = 15_000;

const unavailable = () => new AppError("SERVICE_UNAVAILABLE", FIRESTORE_UNAVAILABLE_MESSAGE);

// Errors that become SERVICE_UNAVAILABLE, with the message of Firestore out
// of reach ([turunan] T54):
// - reads and writes: gRPC UNAVAILABLE (14), DEADLINE_EXCEEDED (4), and
//   RESOURCE_EXHAUSTED (8);
// - writes and transactions also ABORTED (10), which the client gives after
//   its last retry of a transaction that lost against others.
// Other errors, such as ALREADY_EXISTS, are for the caller to handle. Writes
// that a deadline can cut off must be safe to repeat (see createRoom and its
// request ID).
function mapReadError(error: unknown): AppError | null {
  return isFirestoreUnavailable(error) ? unavailable() : null;
}

function mapWriteError(error: unknown): AppError | null {
  return isFirestoreUnavailable(error) || isFirestoreAborted(error) ? unavailable() : null;
}

export function firestoreRead<T>(operation: () => Promise<T>): Promise<T> {
  return withDeadline(operation, FIRESTORE_READ_TIMEOUT_MS, unavailable, mapReadError);
}

// Also used for transactions, which both read and write.
export function firestoreWrite<T>(operation: () => Promise<T>): Promise<T> {
  return withDeadline(operation, FIRESTORE_WRITE_TIMEOUT_MS, unavailable, mapWriteError);
}
