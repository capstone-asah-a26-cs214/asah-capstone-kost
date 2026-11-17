import type { ZodError } from "zod";

// One entry per field that needs fixing, in the `details` shape of
// docs/api-contract.md section 1.3. Shared by forms and server code.

export type FieldError = { field: string; message: string };

// Field name used for problems with the input as a whole, such as input that
// is not an object at all.
export const INPUT_FIELD = "input";

export const UNKNOWN_FIELD_MESSAGE = "Kolom ini tidak dikenal atau tidak boleh diisi di sini.";

export function toFieldErrors(error: ZodError): FieldError[] {
  const byField = new Map<string, string>();
  for (const issue of error.issues) {
    if (issue.code === "unrecognized_keys") {
      const prefix = issue.path.length > 0 ? `${issue.path.join(".")}.` : "";
      for (const key of issue.keys) {
        if (!byField.has(prefix + key)) byField.set(prefix + key, UNKNOWN_FIELD_MESSAGE);
      }
      continue;
    }
    const field = issue.path.length > 0 ? issue.path.join(".") : INPUT_FIELD;
    // The first problem of a field is the one to fix first.
    if (!byField.has(field)) byField.set(field, issue.message);
  }
  return [...byField].map(([field, message]) => ({ field, message }));
}
