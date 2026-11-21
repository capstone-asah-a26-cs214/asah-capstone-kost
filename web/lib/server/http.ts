import "server-only";

import type { AppError, ErrorCode, FieldError } from "./errors";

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

// The HTTP status of each error code, from the table in docs/api-contract.md
// section 1.3.
export const HTTP_STATUS_BY_CODE: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  DUPLICATE_ROOM_CODE: 409,
  PHOTO_LIMIT_REACHED: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  VALIDATION_ERROR: 422,
  RATE_LIMITED: 429,
  CHAT_DAILY_LIMIT_REACHED: 429,
  INTERNAL_ERROR: 500,
  UPSTREAM_ERROR: 502,
  SERVICE_UNAVAILABLE: 503,
  UPSTREAM_TIMEOUT: 504,
};

// An AppError as a route answer. `details` only goes out with
// VALIDATION_ERROR, as section 1.3 says.
export function appErrorResponse(error: AppError): Response {
  const details = error.code === "VALIDATION_ERROR" ? error.details : undefined;
  return errorResponse(HTTP_STATUS_BY_CODE[error.code], error.code, error.message, details);
}
