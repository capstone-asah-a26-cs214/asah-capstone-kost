import "server-only";

import { randomUUID } from "node:crypto";
import { nextWibDayStart, wibDate } from "./day";
import { AppError } from "./errors";
import { getDb, serverTimestamp, Timestamp } from "./firebase";
import { firestoreWrite } from "./firestore-call";
import { requestCookie } from "./http";

// The visitor and daily limits of POST /api/chat (requirement 13,
// docs/api-contract.md section 2.2, design.md "Chat: batas dan pemanasan").
//
// Stored per WIB day, and nothing else (13.15):
// - chatQuotaDays/{day}: { count, updatedAt }, the messages of all visitors;
// - chatVisitorQuotas/{visitorId}_{day}: { count, day, expiresAt, updatedAt },
//   the messages of one visitor. expiresAt is the start of the next WIB day,
//   ready for a Firestore TTL policy that spec gcp-deployment decides on; no
//   policy is set up here ([turunan] T49).
// No address, user agent, message text, or conversation is ever stored, and
// the visitor ID and its cookie never go into a log or an error message.

export const VISITOR_COOKIE_NAME = "visitor";
export const VISITOR_COOKIE_PATH = "/api/chat";
export const VISITOR_COOKIE_MAX_AGE_SECONDS = 24 * 60 * 60;

// [turunan] T5: limits as constants in the code, not environment variables.
// Values set by the repo owner on 3 December 2026 (were 20 and 500). The
// visitor limit can be dodged by dropping the cookie, so the daily limit of
// all visitors is the real cost guard.
export const CHAT_VISITOR_DAILY_LIMIT = 100;
export const CHAT_DAILY_LIMIT = 2_000;

export const CHAT_QUOTA_DAYS_COLLECTION = "chatQuotaDays";
export const CHAT_VISITOR_QUOTAS_COLLECTION = "chatVisitorQuotas";

// A lowercase UUID version 4 (13.4, decision 9).
export const VISITOR_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// The 429 messages (13.8): which limit, when to try again, and the WhatsApp
// button of the manager.
export const RATE_LIMITED_MESSAGE =
  `Anda sudah mengirim ${CHAT_VISITOR_DAILY_LIMIT} pesan chat hari ini, batas untuk setiap pengunjung. ` +
  "Chat bisa dipakai lagi mulai pukul 00.00 WIB. Untuk pertanyaan lain, hubungi pengelola lewat tombol WhatsApp.";
export const CHAT_DAILY_LIMIT_MESSAGE =
  "Batas pesan chat hari ini untuk semua pengunjung sudah tercapai. " +
  "Chat bisa dipakai lagi mulai pukul 00.00 WIB. Sementara itu, hubungi pengelola lewat tombol WhatsApp.";

export type Visitor = { id: string; isNew: boolean };

// The visitor of a request. A missing cookie, or one that is not a lowercase
// UUID version 4, gets a new random ID (13.4). When the header holds the
// cookie twice, the first one counts, as with the session cookie.
export function visitorOf(request: Request): Visitor {
  const value = requestCookie(request, VISITOR_COOKIE_NAME);
  if (value !== undefined && VISITOR_ID_PATTERN.test(value)) return { id: value, isNew: false };
  return { id: randomUUID(), isNew: true };
}

// The Set-Cookie value for a new visitor ID (13.4). Sent only when the ID is
// new ([turunan] T49), so the cookie lives 24 hours from the first message.
export function visitorCookieHeader(id: string): string {
  return `${VISITOR_COOKIE_NAME}=${id}; Max-Age=${VISITOR_COOKIE_MAX_AGE_SECONDS}; Path=${VISITOR_COOKIE_PATH}; HttpOnly; Secure; SameSite=Lax`;
}

function countOf(data: Record<string, unknown> | undefined): number {
  const count = data?.count;
  return typeof count === "number" && Number.isInteger(count) && count > 0 ? count : 0;
}

// Takes one message from both limits, in one transaction (13.5, 13.11):
// 1. the day of all visitors is read first, and a full day refuses with
//    CHAT_DAILY_LIMIT_REACHED without reading the visitor (13.7, 13.17);
// 2. then the visitor, and a full visitor refuses with RATE_LIMITED (13.6);
// 3. otherwise both counts go up by one.
// A refusal changes nothing (13.9). Firestore out of reach, or past the
// write deadline, is SERVICE_UNAVAILABLE from firestoreWrite.
export async function consumeChatQuota(visitorId: string, now: Date = new Date()): Promise<void> {
  if (!VISITOR_ID_PATTERN.test(visitorId)) throw new RangeError("Not a visitor ID.");
  const day = wibDate(now);
  const expiresAt = Timestamp.fromDate(nextWibDayStart(now));
  const db = getDb();
  const dayRef = db.collection(CHAT_QUOTA_DAYS_COLLECTION).doc(day);
  const visitorRef = db.collection(CHAT_VISITOR_QUOTAS_COLLECTION).doc(`${visitorId}_${day}`);
  await firestoreWrite(() =>
    db.runTransaction(async (transaction) => {
      const dayCount = countOf((await transaction.get(dayRef)).data());
      if (dayCount >= CHAT_DAILY_LIMIT) {
        throw new AppError("CHAT_DAILY_LIMIT_REACHED", CHAT_DAILY_LIMIT_MESSAGE);
      }
      const visitorCount = countOf((await transaction.get(visitorRef)).data());
      if (visitorCount >= CHAT_VISITOR_DAILY_LIMIT) {
        throw new AppError("RATE_LIMITED", RATE_LIMITED_MESSAGE);
      }
      const updatedAt = serverTimestamp();
      transaction.set(dayRef, { count: dayCount + 1, updatedAt });
      transaction.set(visitorRef, { count: visitorCount + 1, day, expiresAt, updatedAt });
    }),
  );
}
