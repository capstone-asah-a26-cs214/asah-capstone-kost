import "server-only";

import { z } from "zod";
import { normalizeNearestTopic, type NearestTopic } from "@/lib/chat-topics";
import type { MlPricePrediction, MlPricePredictionPayload } from "@/lib/price-estimate";
import { auditItemsSchema, readAuditResults, type AuditItem, type AuditResult } from "@/lib/schemas/answer-audit";
import { criteriaSchema, type CatalogCriteria } from "@/lib/schemas/catalog-search";
import type { ChatHistoryEntry } from "@/lib/schemas/chat";
import { type FaqTopic, MAX_CHAT_FAQ_ENTRIES, type PublicFaqEntry } from "@/lib/schemas/faq";
import {
  KOST_CAMPUS_OPTIONS,
  KOST_PROFILE_FACILITY_OPTIONS,
  type KostGender,
  type StoredKostProfile,
} from "@/lib/schemas/kost-profile";
import { getConfig } from "./config";
import { effectiveTimeoutMs, testOverridesAllowed } from "./deadline";
import type { PublicRoom } from "./rooms";

// The only module that calls kost-ml (requirement 14, docs/api-contract.md
// section 4, design.md "Hubungan kost-web ke kost-ml"). Imported only by
// chat routes and the server modules listed in tests/ml-boundary.test.ts.
//
// - ML_BASE_URL empty: the fallback answer, with no network connection at
//   all (14.5).
// - ML_BASE_URL with https: an ID token for the service account of the
//   Cloud Run service, from the metadata server, with the origin of
//   ML_BASE_URL as audience (14.6). No package, no key file, no shared token.
// - ML_BASE_URL with http (local): no token is asked for or sent (14.6).
// - One deadline of ML_TIMEOUT_SECONDS covers the token, the call, and
//   reading the answer (14.4, 14.16).
// - kost-ml out of reach, refusing, too slow, or answering anything but a 2xx
//   of the known shape: the fallback answer (14.4).
// Tokens, the Authorization header, the message, and answer bodies never go
// into a log or an error message; the log only names the kind of failure.

export type MlSettings = { baseUrl: string | null; timeoutMs: number };

export function mlSettings(): MlSettings {
  const config = getConfig();
  return { baseUrl: config.mlBaseUrl, timeoutMs: config.mlTimeoutSeconds * 1000 };
}

// ---------------------------------------------------------------------------
// ID token from the metadata server ([turunan] T50)

export const METADATA_IDENTITY_URL =
  "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/identity";
export const TEST_METADATA_URL_ENV = "KOST_TEST_METADATA_URL";
// Short, and always inside the deadline of the whole call.
export const METADATA_TIMEOUT_MS = 2_000;
// A cached token is used until this long before its exp.
export const TOKEN_REFRESH_MARGIN_MS = 5 * 60 * 1000;

// The metadata address. Tests may point it at a stand-in, with the same
// guard as the deadline scale (T32): only while NODE_ENV is "test" and an
// emulator variable is set. Anywhere else the override is ignored.
export function metadataIdentityUrl(
  env: Readonly<Record<string, string | undefined>> = process.env,
): string {
  const override = env[TEST_METADATA_URL_ENV];
  if (override && testOverridesAllowed(env)) return override;
  return METADATA_IDENTITY_URL;
}

type CachedToken = { audience: string; token: string; refreshAt: number };
let cachedToken: CachedToken | null = null;
let pendingToken: { audience: string; promise: Promise<string> } | null = null;

// For tests: forget the cached token.
export function resetTokenCache(): void {
  cachedToken = null;
  pendingToken = null;
}

// The exp claim of a JWT in milliseconds, or null when it cannot be read.
// The signature is not checked: the token comes from the metadata server and
// is only passed on.
function expiryOf(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload: unknown = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const exp = (payload as { exp?: unknown }).exp;
    return typeof exp === "number" && Number.isFinite(exp) && exp > 0 ? exp * 1000 : null;
  } catch {
    return null;
  }
}

class MlCallError extends Error {
  readonly kind: string;
  constructor(kind: string) {
    super(`kost-ml call failed (${kind}).`);
    this.name = "MlCallError";
    this.kind = kind;
  }
}

async function fetchToken(audience: string, signal: AbortSignal): Promise<string> {
  const url = new URL(metadataIdentityUrl());
  url.searchParams.set("audience", audience);
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "Metadata-Flavor": "Google" },
      signal: AbortSignal.any([signal, AbortSignal.timeout(effectiveTimeoutMs(METADATA_TIMEOUT_MS))]),
      redirect: "error",
    });
  } catch {
    throw new MlCallError("token");
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new MlCallError("token");
  }
  let token: string;
  try {
    token = (await response.text()).trim();
  } catch {
    throw new MlCallError("token");
  }
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/.test(token)) throw new MlCallError("token");
  return token;
}

async function idToken(audience: string, signal: AbortSignal): Promise<string> {
  const now = Date.now();
  if (cachedToken && cachedToken.audience === audience && now < cachedToken.refreshAt) {
    return cachedToken.token;
  }
  if (!pendingToken || pendingToken.audience !== audience) {
    const promise = fetchToken(audience, signal).then(
      (token) => {
        const exp = expiryOf(token);
        cachedToken = exp === null ? null : { audience, token, refreshAt: exp - TOKEN_REFRESH_MARGIN_MS };
        return token;
      },
    );
    const entry = { audience, promise };
    pendingToken = entry;
    promise.then(
      () => {
        if (pendingToken === entry) pendingToken = null;
      },
      () => {
        if (pendingToken === entry) pendingToken = null;
      },
    );
  }
  return pendingToken.promise;
}

// Headers for a call to kost-ml: a token only when the base URL uses https.
async function authHeaders(baseUrl: string, signal: AbortSignal): Promise<Record<string, string>> {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:") return {};
  return { Authorization: `Bearer ${await idToken(url.origin, signal)}` };
}

// ---------------------------------------------------------------------------
// POST /chat (contract 4.4)

export const FALLBACK_REASONS = [
  "no_data",
  "low_confidence",
  "out_of_scope",
  "timeout",
  "quota_exhausted",
  "provider_error",
  "ml_unavailable",
] as const;
export type FallbackReason = (typeof FALLBACK_REASONS)[number];
// Contract 0.11 (spec chatbot-conversation): conversational reply types;
// "fallback" is only for technical failures.
export const REPLY_TYPES = [
  "greeting",
  "thanks",
  "smalltalk",
  "answer",
  "clarify",
  "no_data",
  "out_of_scope",
  "handoff",
  "fallback",
  // Contract 0.15 (chatbot-conversation R14): kost-web writes the address into the reply.
  "location",
] as const;
export type ReplyType = (typeof REPLY_TYPES)[number];
// Reply types that must carry a fallback_reason, and those that must not;
// "handoff" may carry the reason behind it.
const REPLY_TYPES_WITH_REASON: ReadonlySet<ReplyType> = new Set(["no_data", "out_of_scope", "fallback"]);
const REPLY_TYPES_WITHOUT_REASON: ReadonlySet<ReplyType> = new Set([
  "greeting",
  "thanks",
  "smalltalk",
  "answer",
  "clarify",
  "location",
]);
// The WhatsApp button shows for these: as one option for no_data, prominent
// for handoff and fallback.
const CONTACT_REPLY_TYPES: ReadonlySet<ReplyType> = new Set(["no_data", "handoff", "fallback"]);

export const MAX_SUGGESTIONS = 4;
export const MAX_SUGGESTION_LENGTH = 40;

// The data of a 200 from POST /api/chat (contract 2.2).
export type ChatReply = {
  reply: string;
  reply_type: ReplyType;
  fallback_reason: FallbackReason | null;
  intent: string | null;
  room_codes: string[];
  suggest_contact: boolean;
  suggestions: string[];
  // Contract 0.15: only for "location" (the map link from the configuration); null otherwise.
  maps_url: string | null;
  // Contract 0.16: true only for an "answer" that answers part of the question.
  partial: boolean;
};

// A partial answer offers the manager's WhatsApp as one option (contract 0.16).
export function suggestsContact(replyType: ReplyType, partial = false): boolean {
  return CONTACT_REPLY_TYPES.has(replyType) || (replyType === "answer" && partial);
}

export const FALLBACK_REPLY_TEXT =
  "Maaf, chatbot sedang tidak bisa menjawab. Silakan tanyakan langsung ke pengelola lewat tombol WhatsApp.";

// The fallback answer of kost-web itself (13.13, 14.4, 14.5).
export function fallbackReply(reason: "ml_unavailable" | "no_data"): ChatReply {
  return {
    reply: FALLBACK_REPLY_TEXT,
    reply_type: "fallback",
    fallback_reason: reason,
    intent: null,
    room_codes: [],
    suggest_contact: true,
    suggestions: [],
    maps_url: null,
    partial: false,
  };
}

// Suggestions as kost-ml sent them, kept only when they are short non-empty
// strings; anything else is dropped, never repaired. At most 4.
export function cleanSuggestions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const kept: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const text = item.trim();
    if (text.length === 0 || Array.from(text).length > MAX_SUGGESTION_LENGTH || kept.includes(text)) continue;
    kept.push(text);
    if (kept.length === MAX_SUGGESTIONS) break;
  }
  return kept;
}

// A kost-ml from before contract 0.11 (for example after a rollback) sends
// answer, clarification, or fallback and no suggestions field (decision
// "Urutan deploy kontrak 0.11", docs/keputusan.md).
export function mapLegacyReplyType(replyType: string, reason: FallbackReason | null): ReplyType {
  if (replyType === "clarification") return "clarify";
  if (replyType === "fallback") {
    if (reason === "no_data" || reason === "low_confidence") return "no_data";
    if (reason === "out_of_scope") return "out_of_scope";
    return "fallback";
  }
  return "answer";
}

// Room facts as kost-ml receives them (contract 4.4, 14.7), built from an
// allow list so a new field of the public shape is not sent by accident.
export type MlRoom = {
  code: string;
  name: string | null;
  room_type: string;
  monthly_price: number | null;
  facilities: string[];
  house_location: PublicRoom["houseLocation"];
  has_ac: boolean;
  status: PublicRoom["status"];
  status_updated_at: string | null;
  is_status_simulated: boolean;
  // Contract 0.18: meters, or null when not recorded.
  length_m: number | null;
  width_m: number | null;
  // Contract 0.20 (catalog-reach R5.2): the date in effect of an occupied
  // room with a real status, YYYY-MM-DD, or null.
  available_from: string | null;
};

// kost-ml refuses a dimension outside 0 < x <= 20 with 422 (contract 4.4).
// The form already keeps values in 0.5-20 m; anything else from an old
// document is sent as not recorded, so one odd room never breaks the chat.
const ML_MAX_DIMENSION_M = 20;

function mlDimension(value: number | null): number | null {
  return value !== null && Number.isFinite(value) && value > 0 && value <= ML_MAX_DIMENSION_M ? value : null;
}

export function toMlRoom(room: PublicRoom): MlRoom {
  return {
    code: room.code,
    name: room.name,
    room_type: room.roomType,
    monthly_price: room.monthlyPrice,
    facilities: [...room.facilities],
    house_location: room.houseLocation,
    has_ac: room.hasAc,
    status: room.status,
    status_updated_at: room.statusUpdatedAt,
    is_status_simulated: room.isStatusSimulated,
    length_m: mlDimension(room.roomLengthM),
    width_m: mlDimension(room.roomWidthM),
    // PublicRoom already holds only a date in effect (R3.3).
    available_from: room.availableFrom,
  };
}

export type MlSite = { name: string; address: string };

export type MlFaqFact = {
  topic: FaqTopic;
  question: string;
  answer: string;
};

export function toMlFaq(entry: PublicFaqEntry): MlFaqFact {
  return {
    topic: entry.topic,
    question: entry.question,
    answer: entry.answer,
  };
}

// The kost profile part of the chatbot knowledge base (spec chatbot-rag R1.3,
// contract 4.4 `profile`). An allow-list: gender, shared facility labels, and
// the nearest campus with its distance. electricityIncluded and updatedAt are
// never sent.
export type MlKostProfile = {
  gender: KostGender;
  shared_facilities: string[];
  nearest_campus: string | null;
  distance_km: number | null;
};

const FACILITY_LABELS = new Map<string, string>(
  KOST_PROFILE_FACILITY_OPTIONS.map((option) => [option.key, option.label]),
);
const CAMPUS_LABELS = new Map<string, string>(KOST_CAMPUS_OPTIONS.map((option) => [option.key, option.label]));

export function toMlProfile(profile: StoredKostProfile): MlKostProfile {
  const campus = profile.nearestCampus === null ? null : (CAMPUS_LABELS.get(profile.nearestCampus) ?? null);
  return {
    gender: profile.gender,
    shared_facilities: profile.sharedFacilities.flatMap((key) => {
      const label = FACILITY_LABELS.get(key);
      return label ? [label] : [];
    }),
    nearest_campus: campus,
    distance_km: campus === null ? null : profile.distNearestCampusKm,
  };
}

export type MlChatInput = {
  message: string;
  history: readonly ChatHistoryEntry[];
  rooms: readonly PublicRoom[];
  site: MlSite;
  faq?: readonly PublicFaqEntry[];
  profile?: StoredKostProfile | null;
};

// The knowledge base kost-ml receives with POST /chat and POST
// /chat/suggestions (contract 4.4 and 4.4a): the same allow lists for both.
export type MlKnowledgeInput = {
  rooms: readonly PublicRoom[];
  faq?: readonly PublicFaqEntry[];
  profile?: StoredKostProfile | null;
};

function knowledgePayload(input: MlKnowledgeInput): {
  rooms: MlRoom[];
  faq: MlFaqFact[] | null;
  profile: MlKostProfile | null;
} {
  const faq = (input.faq ?? []).slice(0, MAX_CHAT_FAQ_ENTRIES).map(toMlFaq);
  return {
    rooms: input.rooms.map(toMlRoom),
    faq: faq.length > 0 ? faq : null,
    profile: input.profile ? toMlProfile(input.profile) : null,
  };
}

// "computed" since contract 0.16 (the room computation path).
export const ANSWER_PATHS = ["retrieval", "keyword", "computed", "fallback"] as const;
export type AnswerPath = (typeof ANSWER_PATHS)[number];

// The answer of kost-ml POST /chat (contract 4.4). Fields beyond these are
// allowed and dropped; the ones listed must have the right type
// ([turunan] T50).
const mlChatAnswerSchema = z.object({
  reply: z.string().min(1),
  // Contract 0.11 values, plus "clarification" from a kost-ml before 0.11.
  reply_type: z.enum([...REPLY_TYPES, "clarification"]),
  fallback_reason: z.enum(FALLBACK_REASONS).exclude(["ml_unavailable"]).nullable(),
  // Contract 0.11. Missing means a kost-ml from before 0.11.
  suggestions: z.array(z.unknown()).optional(),
  intent: z.string(),
  confidence: z.number().min(0).max(1).nullable(),
  is_confident: z.boolean(),
  room_codes: z.array(z.string()),
  generated_by: z.enum(["generative", "static_faq"]),
  model: z.string().nullable(),
  // Contract 0.10 (chatbot-rag). Optional, so a rolled-back kost-ml that does
  // not send it still answers.
  answer_path: z.enum(ANSWER_PATHS).optional(),
  // Contract 0.16. Missing means a kost-ml from before 0.16: read as false.
  partial: z.boolean().optional(),
  // Contract 0.22 (owner-insights). Read loosely: a value outside the closed
  // list, or a kost-ml from before 0.22, is null or [] and never fails the chat.
  nearest_topic: z.unknown().optional(),
  source_ids: z.unknown().optional(),
});

export const MAX_SOURCE_IDS = 10;
const SOURCE_ID_PATTERN = /^[A-Za-z0-9_-]{1,80}$/;

// Contract 0.22: chunk ids only (faq-NN, room code, profile-<id>,
// summary-<id>), never text; anything else is dropped. At most 10.
export function cleanSourceIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const kept: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !SOURCE_ID_PATTERN.test(item) || kept.includes(item)) continue;
    kept.push(item);
    if (kept.length === MAX_SOURCE_IDS) break;
  }
  return kept;
}

function logFailure(kind: string): void {
  console.error(`kost-ml call failed (${kind}).`);
}

function kindOf(error: unknown, signal: AbortSignal): string {
  if (error instanceof MlCallError) return error.kind;
  if (signal.aborted) return "timeout";
  return "unreachable";
}

export type MlChatMeta = {
  isConfident: boolean | null;
  generatedBy: "generative" | "static_faq" | "web_fallback";
  // null when kost-ml was not reached or did not send answer_path.
  answerPath: AnswerPath | null;
  // Contract 0.22 (owner-insights): server side only, never sent to the browser.
  nearestTopic: NearestTopic | null;
  sourceIds: string[];
};

export const WEB_FALLBACK_META: MlChatMeta = {
  isConfident: null,
  generatedBy: "web_fallback",
  answerPath: null,
  nearestTopic: null,
  sourceIds: [],
};

export type MlChatResult = {
  reply: ChatReply;
  meta: MlChatMeta;
};

export async function askKostMlWithMeta(
  input: MlChatInput,
  settings: MlSettings = mlSettings(),
): Promise<MlChatResult> {
  if (!settings.baseUrl) {
    return { reply: fallbackReply("ml_unavailable"), meta: { ...WEB_FALLBACK_META, sourceIds: [] } };
  }
  const signal = AbortSignal.timeout(effectiveTimeoutMs(settings.timeoutMs));
  const knowledge = knowledgePayload(input);
  const sentCodes = new Set(knowledge.rooms.map((room) => room.code));
  const body = JSON.stringify({
    message: input.message,
    history: input.history.map(({ role, content }) => ({ role, content })),
    rooms: knowledge.rooms,
    site: { name: input.site.name, address: input.site.address },
    ...(knowledge.faq ? { faq: knowledge.faq } : {}),
    ...(knowledge.profile ? { profile: knowledge.profile } : {}),
  });
  try {
    const headers = await authHeaders(settings.baseUrl, signal);
    let response: Response;
    try {
      response = await fetch(`${settings.baseUrl}/chat`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
        body,
        signal,
        redirect: "error",
      });
    } catch {
      throw new MlCallError(signal.aborted ? "timeout" : "unreachable");
    }
    if (response.status < 200 || response.status > 299) {
      await response.body?.cancel().catch(() => undefined);
      throw new MlCallError("status");
    }
    let value: unknown;
    try {
      value = JSON.parse(await response.text());
    } catch {
      throw new MlCallError(signal.aborted ? "timeout" : "shape");
    }
    const parsed = mlChatAnswerSchema.safeParse(value);
    if (!parsed.success) throw new MlCallError("shape");
    const answer = parsed.data;
    let replyType: ReplyType;
    if (answer.suggestions === undefined) {
      // Before contract 0.11: fallback_reason is set exactly for fallback.
      if (answer.reply_type !== "answer" && answer.reply_type !== "clarification" && answer.reply_type !== "fallback") {
        throw new MlCallError("shape");
      }
      if ((answer.reply_type === "fallback") !== (answer.fallback_reason !== null)) {
        throw new MlCallError("shape");
      }
      replyType = mapLegacyReplyType(answer.reply_type, answer.fallback_reason);
    } else {
      if (answer.reply_type === "clarification") throw new MlCallError("shape");
      replyType = answer.reply_type;
      if (REPLY_TYPES_WITH_REASON.has(replyType) && answer.fallback_reason === null) {
        throw new MlCallError("shape");
      }
      if (REPLY_TYPES_WITHOUT_REASON.has(replyType) && answer.fallback_reason !== null) {
        throw new MlCallError("shape");
      }
    }
    // Only an "answer" can be partial; the flag on any other type is dropped.
    const partial = replyType === "answer" && answer.partial === true;
    return {
      reply: {
        reply: answer.reply,
        reply_type: replyType,
        fallback_reason: answer.fallback_reason,
        intent: answer.intent,
        room_codes: answer.room_codes.filter((code) => sentCodes.has(code)),
        suggest_contact: suggestsContact(replyType, partial),
        suggestions: cleanSuggestions(answer.suggestions),
        // The route fills this for "location" from its own configuration (contract 0.15).
        maps_url: null,
        partial,
      },
      meta: {
        isConfident: answer.is_confident,
        generatedBy: answer.generated_by,
        answerPath: answer.answer_path ?? null,
        nearestTopic: normalizeNearestTopic(answer.nearest_topic),
        sourceIds: cleanSourceIds(answer.source_ids),
      },
    };
  } catch (error) {
    logFailure(kindOf(error, signal));
    return { reply: fallbackReply("ml_unavailable"), meta: { ...WEB_FALLBACK_META, sourceIds: [] } };
  }
}

export async function askKostMl(input: MlChatInput, settings: MlSettings = mlSettings()): Promise<ChatReply> {
  return (await askKostMlWithMeta(input, settings)).reply;
}

// ---------------------------------------------------------------------------
// Warm-up with suggestions (14.1 to 14.3, updated by spec chatbot-conversation
// R6 and contract 0.11 sections 2.3 and 4.4a)

const mlSuggestionsAnswerSchema = z.object({ suggestions: z.array(z.unknown()) });

// POST /chat/suggestions of kost-ml: the first pills of the chat widget, and
// the call that starts an instance before the first message. One deadline of
// ML_TIMEOUT_SECONDS. Any trouble, a 404 from a kost-ml before contract 0.11
// included, gives no suggestions; it never throws.
export async function fetchKostMlSuggestions(
  input: MlKnowledgeInput,
  settings: MlSettings = mlSettings(),
): Promise<string[]> {
  if (!settings.baseUrl) return [];
  const signal = AbortSignal.timeout(effectiveTimeoutMs(settings.timeoutMs));
  const knowledge = knowledgePayload(input);
  const body = JSON.stringify({
    rooms: knowledge.rooms,
    ...(knowledge.faq ? { faq: knowledge.faq } : {}),
    ...(knowledge.profile ? { profile: knowledge.profile } : {}),
  });
  try {
    const headers = await authHeaders(settings.baseUrl, signal);
    let response: Response;
    try {
      response = await fetch(`${settings.baseUrl}/chat/suggestions`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
        body,
        signal,
        redirect: "error",
      });
    } catch {
      throw new MlCallError(signal.aborted ? "timeout" : "unreachable");
    }
    if (response.status < 200 || response.status > 299) {
      await response.body?.cancel().catch(() => undefined);
      throw new MlCallError("status");
    }
    let value: unknown;
    try {
      value = JSON.parse(await response.text());
    } catch {
      throw new MlCallError(signal.aborted ? "timeout" : "shape");
    }
    const parsed = mlSuggestionsAnswerSchema.safeParse(value);
    if (!parsed.success) throw new MlCallError("shape");
    return cleanSuggestions(parsed.data.suggestions);
  } catch (error) {
    logFailure(`suggestions ${kindOf(error, signal)}`);
    return [];
  }
}

// ---------------------------------------------------------------------------
// POST /predict-price (contract 4.5, price-prediction Tahap 2)

export type { MlPricePrediction };

const mlPricePredictionAnswerSchema = z.object({
  predicted_price: z.number().int().nonnegative(),
  lower_bound: z.number().int().nonnegative(),
  upper_bound: z.number().int().nonnegative(),
  cv_mape_pct: z.number().finite().nonnegative(),
  model_version: z.string().min(1),
  resolved_subdistrict: z.string().min(1),
  assumed_absent_features: z.array(z.string()),
});

// Calls kost-ml POST /predict-price for manager-panel room price estimates.
// Returns null on any failure (missing ML_BASE_URL, timeout, non-2xx, invalid
// shape, token error) and logs only the failure kind without feature values.
export async function predictKostMlPrice(
  input: MlPricePredictionPayload,
  settings: MlSettings = mlSettings(),
): Promise<MlPricePrediction | null> {
  if (!settings.baseUrl) return null;
  const signal = AbortSignal.timeout(effectiveTimeoutMs(settings.timeoutMs));
  const body = JSON.stringify({
    size_m2: input.size_m2,
    gender: input.gender,
    electricity_included: input.electricity_included,
    latitude: input.latitude,
    longitude: input.longitude,
    nearest_campus: input.nearest_campus,
    dist_nearest_campus_km: input.dist_nearest_campus_km,
    facilities: input.facilities,
    facility_total: input.facility_total,
  });
  try {
    const headers = await authHeaders(settings.baseUrl, signal);
    let response: Response;
    try {
      response = await fetch(`${settings.baseUrl}/predict-price`, {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
        body,
        signal,
        redirect: "error",
      });
    } catch {
      throw new MlCallError(signal.aborted ? "timeout" : "unreachable");
    }
    if (response.status < 200 || response.status > 299) {
      await response.body?.cancel().catch(() => undefined);
      throw new MlCallError("status");
    }
    let value: unknown;
    try {
      value = JSON.parse(await response.text());
    } catch {
      throw new MlCallError(signal.aborted ? "timeout" : "shape");
    }
    const parsed = mlPricePredictionAnswerSchema.safeParse(value);
    if (!parsed.success) throw new MlCallError("shape");
    const answer = parsed.data;
    if (answer.lower_bound > answer.upper_bound) throw new MlCallError("shape");
    return {
      predictedPrice: answer.predicted_price,
      lowerBound: answer.lower_bound,
      upperBound: answer.upper_bound,
      cvMapePct: answer.cv_mape_pct,
      modelVersion: answer.model_version,
      resolvedSubdistrict: answer.resolved_subdistrict,
      assumedAbsentFeatures: answer.assumed_absent_features,
    };
  } catch (error) {
    logFailure(`predict price ${kindOf(error, signal)}`);
    return null;
  }
}

// The two deterministic utilities have no history or text logging.
async function postForCriteria(
  path: "/audit-answer" | "/parse-room-query",
  body: { items: AuditItem[] } | { query: string },
  settings: MlSettings,
): Promise<unknown> {
  if (!settings.baseUrl) return null;
  const signal = AbortSignal.timeout(effectiveTimeoutMs(settings.timeoutMs));
  try {
    const headers = await authHeaders(settings.baseUrl, signal);
    const response = await fetch(`${settings.baseUrl}${path}`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(body),
      signal,
      cache: "no-store",
      redirect: "error",
    });
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => undefined);
      return null;
    }
    return await response.json();
  } catch {
    return null;
  }
}

export async function auditKostMlAnswers(
  items: AuditItem[],
  settings: MlSettings = mlSettings(),
): Promise<AuditResult[] | null> {
  const input = auditItemsSchema.safeParse(items);
  if (!input.success) return null;
  const response = await postForCriteria("/audit-answer", { items: input.data }, settings);
  return readAuditResults(input.data, response);
}

export async function parseKostMlRoomQuery(
  query: string,
  settings: MlSettings = mlSettings(),
): Promise<CatalogCriteria | null> {
  const result = await postForCriteria("/parse-room-query", { query }, settings);
  return criteriaSchema.safeParse(result).data ?? null;
}
