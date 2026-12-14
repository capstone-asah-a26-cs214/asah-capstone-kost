import { catalogQuerySchema, INVALID_QUERY, SEARCH_UNAVAILABLE } from "@/lib/schemas/catalog-search";
import { originMatchesHost } from "@/lib/server/admin-action";
import { AppError } from "@/lib/server/errors";
import { errorResponse, JSON_CONTENT_TYPE } from "@/lib/server/http";
import { parseKostMlRoomQuery } from "@/lib/server/ml-client";
import { readLimitedBody } from "@/lib/server/upload-body";

// Contract 2.7. No room reads, personalization, chat quota, logs or persistence.
export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get("origin");
  if (!origin || !originMatchesHost(origin, request)) {
    return errorResponse(403, "FORBIDDEN", "Asal permintaan tidak sah.");
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return errorResponse(415, "UNSUPPORTED_MEDIA_TYPE", "Kirim pencarian sebagai JSON.");
  }
  let value: unknown;
  try {
    const body = await readLimitedBody(request, 2048, () => new AppError("PAYLOAD_TOO_LARGE", INVALID_QUERY));
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch (error) {
    if (error instanceof AppError && error.code === "PAYLOAD_TOO_LARGE") {
      return errorResponse(413, error.code, INVALID_QUERY);
    }
    return errorResponse(400, "BAD_REQUEST", "Isi pencarian tidak terbaca.");
  }
  const input = catalogQuerySchema.safeParse(value);
  if (!input.success) return errorResponse(422, "VALIDATION_ERROR", INVALID_QUERY);
  const data = await parseKostMlRoomQuery(input.data.query);
  if (!data) return errorResponse(503, "SERVICE_UNAVAILABLE", SEARCH_UNAVAILABLE);
  return Response.json({ data }, {
    headers: { "Content-Type": JSON_CONTENT_TYPE, "Cache-Control": "no-store" },
  });
}
