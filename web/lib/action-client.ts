import type { FieldError } from "@/lib/schemas/errors";
import type { ActionResult } from "@/lib/server/admin-action";

// Calls a panel Server Action from a browser component (room-management
// design "Komponen"). A failure result of adminAction() comes back as it is.
// A call that throws, because the request did not reach the server or its
// answer was cut off or was not an action answer at all (a 503 from a proxy,
// a lost connection), becomes a failure of its own with a fixed message:
// whether the change was stored is not known then.

// [turunan] K13: wording for an action whose answer did not arrive.
export const CONNECTION_LOST_MESSAGE =
  "Permintaan tidak sampai ke server atau jawabannya terputus. Periksa sambungan, lalu coba lagi.";

export type ClientActionError =
  | { code: Extract<ActionResult<never>, { ok: false }>["error"]["code"]; message: string; details?: FieldError[] }
  | { code: "CONNECTION_LOST"; message: string; details?: undefined };

export type ClientActionResult<T> = { ok: true; data: T } | { ok: false; error: ClientActionError };

export async function callAction<T>(
  action: (input: unknown) => Promise<ActionResult<T>>,
  input: unknown,
  lostMessage: string = CONNECTION_LOST_MESSAGE,
): Promise<ClientActionResult<T>> {
  try {
    return await action(input);
  } catch {
    return { ok: false, error: { code: "CONNECTION_LOST", message: lostMessage } };
  }
}
