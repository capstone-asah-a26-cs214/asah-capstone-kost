import { consumeChatQuota, visitorCookieHeader, visitorOf } from "@/lib/server/chat-quota";
import { readChatRequest } from "@/lib/server/chat-request";
import { AppError } from "@/lib/server/errors";
import { appErrorResponse, JSON_CONTENT_TYPE } from "@/lib/server/http";
import { askKostMl, fallbackReply, type ChatReply } from "@/lib/server/ml-client";
import { listPublicRooms } from "@/lib/server/rooms";
import { getSiteInfo } from "@/lib/server/site";

// POST /api/chat (requirement 13 and 14, docs/api-contract.md section 2.2).
//
// [turunan] T51, in this order:
// 1. The body (lib/server/chat-request.ts): 400, 413, or 422. A request that
//    fails here is not counted and gets no visitor cookie (13.10).
// 2. The visitor from the visitor cookie, or a new ID (13.4).
// 3. One message off both limits, before kost-ml is called (13.5): 429 with
//    the message of chat-quota when a limit is reached, and kost-ml is not
//    called (13.9). Firestore out of reach, or any other failure of the
//    quota: the fallback with no_data, and kost-ml is not called (13.13).
// 4. Public rooms, without rooms whose data is simulated (13.14). Firestore
//    out of reach: the fallback with no_data; the message is already counted.
// 5. kost-ml through ml-client, which sends only role and content of each
//    history entry and room facts of the public shape. Any trouble is the
//    fallback with ml_unavailable (14.4, 14.5).
// Every answer is 200 except the errors above, never cached. A new visitor
// ID goes out as the cookie on every answer after step 2, the fallback after
// a failed quota included: a quota transaction may still commit after its
// deadline (design.md Risks), and that count then belongs to the visitor
// who holds the cookie. The visitor ID, the message, and the cookie never go
// into a log.

function withVisitorCookie(response: Response, cookie: string | null): Response {
  if (cookie) response.headers.append("Set-Cookie", cookie);
  return response;
}

function replyResponse(reply: ChatReply, cookie: string | null): Response {
  return withVisitorCookie(
    Response.json(
      { data: reply },
      { status: 200, headers: { "Content-Type": JSON_CONTENT_TYPE, "Cache-Control": "no-store" } },
    ),
    cookie,
  );
}

function kindOf(error: unknown): string {
  return error instanceof AppError ? error.code : error instanceof Error ? error.name : typeof error;
}

export async function POST(request: Request): Promise<Response> {
  let chat;
  try {
    chat = await readChatRequest(request);
  } catch (error) {
    if (error instanceof AppError) return appErrorResponse(error);
    throw error;
  }

  const visitor = visitorOf(request);
  const cookie = visitor.isNew ? visitorCookieHeader(visitor.id) : null;

  try {
    await consumeChatQuota(visitor.id);
  } catch (error) {
    if (error instanceof AppError && (error.code === "RATE_LIMITED" || error.code === "CHAT_DAILY_LIMIT_REACHED")) {
      return withVisitorCookie(appErrorResponse(error), cookie);
    }
    console.error(`Chat quota not checked (${kindOf(error)}).`);
    return replyResponse(fallbackReply("no_data"), cookie);
  }

  let rooms;
  try {
    rooms = (await listPublicRooms()).filter((room) => !room.isDataSimulated);
  } catch (error) {
    console.error(`Chat rooms not read (${kindOf(error)}).`);
    return replyResponse(fallbackReply("no_data"), cookie);
  }

  const site = getSiteInfo();
  const reply = await askKostMl({
    message: chat.message,
    history: chat.history ?? [],
    rooms,
    site: { name: site.name, address: site.address },
  });
  return replyResponse(reply, cookie);
}
