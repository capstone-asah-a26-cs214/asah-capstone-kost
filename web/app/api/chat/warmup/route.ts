import { listPublicFaqEntries } from "@/lib/server/faq";
import { requestCookie } from "@/lib/server/http";
import { getKostProfile } from "@/lib/server/kost-profile";
import { fetchKostMlSuggestions, mlSettings, type MlSettings } from "@/lib/server/ml-client";
import { listPublicRooms } from "@/lib/server/rooms";
import type { PublicFaqEntry } from "@/lib/schemas/faq";
import type { StoredKostProfile } from "@/lib/schemas/kost-profile";
import type { PublicRoom } from "@/lib/server/rooms";

// POST /api/chat/warmup (requirement 14.1 to 14.3 of project-foundation,
// updated by spec chatbot-conversation R6; docs/api-contract.md section 2.3,
// contract 0.11). The chat widget sends it when it opens: it starts an
// instance of kost-ml before the first message and gives the first pills.
//
// - With the chat_warmup cookie (set by this route, 30 seconds): suggestions
//   [] without reading Firestore and without calling kost-ml. The limit can be
//   passed by dropping the cookie; the owner accepted that risk
//   (docs/keputusan.md, 3 December 2026).
// - Without ML_BASE_URL: suggestions [] without reading Firestore.
// - Otherwise public rooms (without simulated data), verified FAQ, and the
//   kost profile are read without a cache; a failed read is not fatal. Then
//   POST /chat/suggestions of kost-ml through ml-client, within
//   ML_TIMEOUT_SECONDS. Any trouble gives suggestions [].
// - Always 200 with { data: { suggestions } }, never cached, never thrown.
// - No Gemini, no embedding, no chat quota. The body is not read.

const WARMUP_COOKIE_NAME = "chat_warmup";
const WARMUP_COOKIE_PATH = "/api/chat/warmup";
const WARMUP_COOKIE_MAX_AGE_SECONDS = 30;

function warmupCookieHeader(): string {
  return `${WARMUP_COOKIE_NAME}=1; Max-Age=${WARMUP_COOKIE_MAX_AGE_SECONDS}; Path=${WARMUP_COOKIE_PATH}; HttpOnly; Secure; SameSite=Lax`;
}

function suggestionsResponse(suggestions: string[], setCookie: boolean): Response {
  const response = Response.json(
    { data: { suggestions } },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
  if (setCookie) response.headers.append("Set-Cookie", warmupCookieHeader());
  return response;
}

async function readOrNull<T>(label: string, read: () => Promise<T>): Promise<T | null> {
  try {
    return await read();
  } catch {
    // Only the kind of read goes into a log.
    console.error(`Chat warm-up ${label} not read.`);
    return null;
  }
}

export async function POST(request: Request): Promise<Response> {
  if (requestCookie(request, WARMUP_COOKIE_NAME) !== undefined) {
    return suggestionsResponse([], false);
  }
  let settings: MlSettings;
  try {
    settings = mlSettings();
  } catch {
    console.error("Chat warm-up failed (unexpected).");
    return suggestionsResponse([], true);
  }
  if (!settings.baseUrl) return suggestionsResponse([], true);

  const rooms: PublicRoom[] =
    (await readOrNull("rooms", async () => (await listPublicRooms()).filter((room) => !room.isDataSimulated))) ?? [];
  const faq: PublicFaqEntry[] = (await readOrNull("faq", listPublicFaqEntries)) ?? [];
  const profile: StoredKostProfile | null = await readOrNull("kost profile", getKostProfile);

  let suggestions: string[] = [];
  try {
    suggestions = await fetchKostMlSuggestions({ rooms, faq, profile }, settings);
  } catch {
    console.error("Chat warm-up failed (unexpected).");
  }
  return suggestionsResponse(suggestions, true);
}
