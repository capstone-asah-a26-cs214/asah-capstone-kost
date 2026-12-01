import { whatsappClickSchema, type WhatsappClickInput } from "@/lib/schemas/whatsapp-click";
import { originMatchesHost, sessionCookieOf } from "@/lib/server/admin-action";
import { checkSessionCookie } from "@/lib/server/auth";
import { AppError } from "@/lib/server/errors";
import { getPublicRoom } from "@/lib/server/rooms";
import { readLimitedBody } from "@/lib/server/upload-body";
import { MAX_CLICK_BODY_BYTES, recordWhatsappClick } from "@/lib/server/whatsapp-clicks";

// POST /api/whatsapp-clicks (requirement 15, docs/api-contract.md 2.4).
//
// The answer is always the same 204 without a body, whether the click was
// counted or not (15.2), so it tells nobody which rooms are public or whether
// a session is valid. The cookie is never removed here.
//
// [turunan] T46, checks from the cheapest to the dearest:
// 1. Origin: absent, or the host of the request (15.6). "null" is foreign.
// 2. Body: at most MAX_CLICK_BODY_BYTES, read as JSON whatever its
//    Content-Type, since navigator.sendBeacon with a string sends
//    text/plain;charset=UTF-8 (15.3).
// 3. The room is public (15.4).
// 4. A non-empty __session cookie is checked: a valid manager session, or a
//    session that cannot be checked, is not counted (15.5, 15.15). A cookie
//    shown not to be a manager session is an ordinary visitor and counts.
// 5. The atomic increment (15.1, 15.8).
// A failure anywhere means the click is not counted, still with 204 (15.7).

function noContent(): Response {
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

const notValid = () => new AppError("BAD_REQUEST", "Isi permintaan tidak sah.");

async function readClick(request: Request): Promise<WhatsappClickInput | null> {
  let body: Buffer;
  try {
    body = await readLimitedBody(request, MAX_CLICK_BODY_BYTES, notValid);
  } catch {
    return null;
  }
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return null;
  }
  const parsed = whatsappClickSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

async function isManagerOrUnknown(request: Request): Promise<boolean> {
  const cookie = sessionCookieOf(request);
  if (!cookie) return false;
  const session = await checkSessionCookie(cookie);
  return session.status !== "none";
}

// The room click to count, or null when the click is not counted.
async function countableClick(request: Request): Promise<WhatsappClickInput | null> {
  const origin = request.headers.get("origin");
  if (origin !== null && !originMatchesHost(origin, request)) return null;
  const click = await readClick(request);
  if (click === null) return null;
  const room = await getPublicRoom(click.room_code);
  if (!room) return null;
  if (await isManagerOrUnknown(request)) return null;
  return { room_code: room.code, source: click.source };
}

export async function POST(request: Request): Promise<Response> {
  try {
    const click = await countableClick(request);
    if (click !== null) await recordWhatsappClick(click.room_code, undefined, click.source);
  } catch (error) {
    // Only the kind of failure goes into the log: no room code, header,
    // address, user agent, or cookie (15.9).
    const kind = error instanceof AppError ? error.code : error instanceof Error ? error.name : typeof error;
    console.error(`WhatsApp click not counted (${kind}).`);
  }
  return noContent();
}
