import { MAX_CHAT_FAQ_ENTRIES, type PublicFaqEntry } from "@/lib/schemas/faq";
import { chatAnswerSourceIds, recordChatAnswerSafe } from "@/lib/server/chat-answers";
import { recordChatEventSafe } from "@/lib/server/chat-events";
import { withLocation } from "@/lib/server/chat-location";
import { consumeChatQuota, visitorCookieHeader, visitorOf } from "@/lib/server/chat-quota";
import { readChatRequest } from "@/lib/server/chat-request";
import { AppError } from "@/lib/server/errors";
import { listPublicFaqEntries } from "@/lib/server/faq";
import { appErrorResponse, JSON_CONTENT_TYPE } from "@/lib/server/http";
import { getKostProfile } from "@/lib/server/kost-profile";
import {
  askKostMlWithMeta,
  fallbackReply,
  type ChatReply,
  type MlChatMeta,
  WEB_FALLBACK_META,
} from "@/lib/server/ml-client";
import { listPublicRooms } from "@/lib/server/rooms";
import { getSiteInfo } from "@/lib/server/site";
import type { StoredKostProfile } from "@/lib/schemas/kost-profile";

// POST /api/chat (requirement 13 and 14, docs/api-contract.md section 2.2).
//
// [turunan] T51, in this order:
// 1. The body (lib/server/chat-request.ts): 400, 413, or 422. A request that
//    fails here is not counted and gets no visitor cookie (13.10); a failure
//    of this step that is not one of those errors is the fallback with
//    no_data, also not counted and without a cookie.
// 2. The visitor from the visitor cookie, or a new ID (13.4).
// 3. One message off both limits, before kost-ml is called (13.5): 429 with
//    the message of chat-quota when a limit is reached, and kost-ml is not
//    called (13.9). Firestore out of reach, or any other failure of the
//    quota: the fallback with no_data, and kost-ml is not called (13.13).
// 4. Public rooms, without rooms whose data is simulated (13.14). Firestore
//    out of reach: the fallback with no_data; the message is already counted.
// 5. kost-ml through ml-client, which sends only role and content of each
//    history entry and room facts of the public shape. Any trouble is the
//    fallback with ml_unavailable (14.4, 14.5), and so is a failure of this
//    step itself, such as a configuration that cannot be read. Verified FAQ
//    and the kost profile (chatbot-rag R1) go along when they can be read.
// The route never throws, so Next never answers 500. A log names only the
// kind of failure: SERVICE_UNAVAILABLE, or "unexpected" for anything else
// (an error that is not an AppError, or an AppError of another code), kept
// apart so a bug does not look like Firestore out of reach.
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

// Only the kind goes into a log, never the error itself: its message could
// hold the visitor ID or the text of the message.
function failureKind(error: unknown): "SERVICE_UNAVAILABLE" | "unexpected" {
  return error instanceof AppError && error.code === "SERVICE_UNAVAILABLE" ? "SERVICE_UNAVAILABLE" : "unexpected";
}

export async function POST(request: Request): Promise<Response> {
  let chat;
  try {
    chat = await readChatRequest(request);
  } catch (error) {
    if (error instanceof AppError) return appErrorResponse(error);
    // Not counted and no cookie, as for the errors of step 1.
    console.error("Chat request not read (unexpected).");
    return replyResponse(fallbackReply("no_data"), null);
  }

  const visitor = visitorOf(request);
  const cookie = visitor.isNew ? visitorCookieHeader(visitor.id) : null;

  try {
    await consumeChatQuota(visitor.id);
  } catch (error) {
    if (error instanceof AppError && (error.code === "RATE_LIMITED" || error.code === "CHAT_DAILY_LIMIT_REACHED")) {
      return withVisitorCookie(appErrorResponse(error), cookie);
    }
    console.error(`Chat quota not checked (${failureKind(error)}).`);
    return replyResponse(fallbackReply("no_data"), cookie);
  }

  let rooms;
  try {
    rooms = (await listPublicRooms()).filter((room) => !room.isDataSimulated);
  } catch (error) {
    console.error(`Chat rooms not read (${failureKind(error)}).`);
    return replyResponse(fallbackReply("no_data"), cookie);
  }

  let faq: PublicFaqEntry[] = [];
  try {
    faq = await listPublicFaqEntries();
  } catch (error) {
    // Degrade safely: room-fact answers continue even if faqEntries cannot be read.
    console.error(`Chat faq not read (${failureKind(error)}).`);
  }

  // chatbot-rag R1.3: the kost profile is part of the chatbot knowledge base.
  // Not saved yet or not readable: the chat goes on without it.
  let profile: StoredKostProfile | null = null;
  try {
    profile = await getKostProfile();
  } catch (error) {
    console.error(`Chat kost profile not read (${failureKind(error)}).`);
  }

  let reply: ChatReply;
  let meta: MlChatMeta;
  let address: string | null = null;
  try {
    const site = getSiteInfo();
    address = site.address;
    const result = await askKostMlWithMeta({
      message: chat.message,
      history: chat.history ?? [],
      rooms,
      site: { name: site.name, address: site.address },
      faq,
      profile,
    });
    // Contract 0.15 (chatbot-conversation R14): a location reply gets the
    // address and map link from this service's configuration.
    reply = withLocation(result.reply, site, profile);
    meta = result.meta;
  } catch {
    console.error("Chat reply not asked (unexpected).");
    reply = fallbackReply("ml_unavailable");
    meta = { ...WEB_FALLBACK_META, sourceIds: [] };
  }

  // Metadata-only chatbot outcome log (spec 11 R7, CB5); never disrupts the 200 answer.
  await recordChatEventSafe({
    intent: reply.intent,
    isConfident: meta.isConfident,
    generatedBy: meta.generatedBy,
    fallbackReason: reply.fallback_reason,
    roomCodesCount: reply.room_codes.length,
    // kost-web's own fallback (kost-ml not reached) is the fallback path too.
    answerPath: meta.generatedBy === "web_fallback" ? "fallback" : meta.answerPath,
    // Contract 0.11: the reply type only; the history and suggestions are never stored.
    replyType: reply.reply_type,
    // Contract 0.16 (chatbot-conversation R18.4): whether the answer was partial; no text.
    partial: reply.partial,
    // Contract 0.22 (owner-insights R3.3): the nearest topic, a closed category; no text.
    nearestTopic: meta.nearestTopic,
  });

  // Contract 0.22 (owner-insights R4): the masked ANSWER text, never the
  // question; never disrupts the 200 answer.
  await recordChatAnswerSafe(
    {
      text: reply.reply,
      replyType: reply.reply_type,
      answerPath: meta.generatedBy === "web_fallback" ? "fallback" : meta.answerPath,
      sourceIds: chatAnswerSourceIds(meta.sourceIds, faq.slice(0, MAX_CHAT_FAQ_ENTRIES)),
    },
    address,
  );

  return replyResponse(reply, cookie);
}
