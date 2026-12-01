import { visitInputSchema, type VisitInput } from "@/lib/schemas/visit";
import { originMatchesHost, sessionCookieOf } from "@/lib/server/admin-action";
import { checkSessionCookie } from "@/lib/server/auth";
import { AppError } from "@/lib/server/errors";
import { getPublicRoom } from "@/lib/server/rooms";
import { readLimitedBody } from "@/lib/server/upload-body";
import { MAX_VISIT_BODY_BYTES, recordVisit } from "@/lib/server/visits";

// POST /api/visits (docs/api-contract.md section 2.6; spec business-indicators
// R2.5). Mirrors POST /api/whatsapp-clicks (T46): always returns 204 no-store,
// never reveals whether a room is public or whether a session is valid, never
// clears cookies, and never stores or logs IP, user agent, referrer, or IDs.

function noContent(): Response {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

const notValid = () => new AppError("BAD_REQUEST", "Isi permintaan tidak sah.");

async function readVisit(request: Request): Promise<VisitInput | null> {
  let body: Buffer;
  try {
    body = await readLimitedBody(request, MAX_VISIT_BODY_BYTES, notValid);
  } catch {
    return null;
  }
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return null;
  }
  const parsed = visitInputSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

async function isManagerOrUnknown(request: Request): Promise<boolean> {
  const cookie = sessionCookieOf(request);
  if (!cookie) return false;
  const session = await checkSessionCookie(cookie);
  return session.status !== "none";
}

async function countableVisit(request: Request): Promise<VisitInput | null> {
  const origin = request.headers.get("origin");
  if (origin !== null && !originMatchesHost(origin, request)) return null;
  const visit = await readVisit(request);
  if (visit === null) return null;
  if (visit.page === "kamar") {
    const room = await getPublicRoom(visit.room_code);
    if (!room) return null;
    visit.room_code = room.code;
  }
  if (await isManagerOrUnknown(request)) return null;
  return visit;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const visit = await countableVisit(request);
    if (visit !== null) await recordVisit(visit);
  } catch (error) {
    const kind = error instanceof AppError ? error.code : error instanceof Error ? error.name : typeof error;
    console.error(`Visit not counted (${kind}).`);
  }
  return noContent();
}
