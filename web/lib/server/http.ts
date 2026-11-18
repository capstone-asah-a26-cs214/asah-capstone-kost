import "server-only";

import type { ErrorCode, FieldError } from "./errors";

// JSON error responses in the shape of docs/api-contract.md section 1.3:
// { "error": { "code", "message", "details"? } }. The message is shown to the
// user and never holds a stack trace, token, cookie, or personal data.

export const JSON_CONTENT_TYPE = "application/json; charset=utf-8";

export function errorResponse(
  status: number,
  code: ErrorCode,
  message: string,
  details?: FieldError[],
): Response {
  return Response.json(
    { error: details ? { code, message, details } : { code, message } },
    {
      status,
      headers: {
        "Content-Type": JSON_CONTENT_TYPE,
        // Error answers are never cached, so a fixed problem is seen at once.
        "Cache-Control": "no-store",
      },
    },
  );
}
