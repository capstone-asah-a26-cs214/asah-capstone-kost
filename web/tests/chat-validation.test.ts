import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/chat/route";
import {
  CHAT_BAD_REQUEST_MESSAGE,
  CHAT_TOO_LARGE_MESSAGE,
  CHAT_VALIDATION_MESSAGE,
  MAX_CHAT_BODY_BYTES,
} from "@/lib/server/chat-request";

// POST /api/chat, the validation of task 44 (13.1 to 13.3). Since task 47 a
// valid body goes on to the quota, the rooms, and kost-ml; here those are
// stand-ins, so no Firestore and no kost-ml are reached, and the tests count
// how often the quota is asked. The whole route is tested against the
// emulator in tests/emulator/chat-route.test.ts.

const calls = vi.hoisted(() => ({ quota: 0, kostMl: 0 }));
vi.mock("@/lib/server/chat-quota", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/chat-quota")>();
  return {
    ...actual,
    consumeChatQuota: async () => {
      calls.quota += 1;
    },
  };
});
vi.mock("@/lib/server/rooms", () => ({ listPublicRooms: async () => [] }));
vi.mock("@/lib/server/site", () => ({
  getSiteInfo: () => ({ name: "Kost uji", address: "Alamat uji", mapLocation: null, whatsappNumber: null }),
}));
vi.mock("@/lib/server/chat-events", () => ({
  recordChatEventSafe: async () => undefined,
}));
vi.mock("@/lib/server/ml-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/ml-client")>();
  return {
    ...actual,
    askKostMl: async () => {
      calls.kostMl += 1;
      return actual.fallbackReply("ml_unavailable");
    },
    askKostMlWithMeta: async () => {
      calls.kostMl += 1;
      return {
        reply: actual.fallbackReply("ml_unavailable"),
        meta: { isConfident: null, generatedBy: "web_fallback" as const },
      };
    },
  };
});

beforeEach(() => {
  calls.quota = 0;
  calls.kostMl = 0;
});

const URL_CHAT = "http://localhost:3000/api/chat";

function post(body: BodyInit | null, headers: Record<string, string> = {}): Promise<Response> {
  return POST(
    new Request(URL_CHAT, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body,
    }),
  );
}

// A body sent in pieces, without Content-Length, so only the counted limit
// can stop it.
function streamed(bytes: Uint8Array<ArrayBuffer>, pieceBytes = 4096): Request {
  let offset = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.byteLength) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.slice(offset, offset + pieceBytes));
      offset += pieceBytes;
    },
  });
  return new Request(URL_CHAT, {
    method: "POST",
    body: stream,
    // @ts-expect-error duplex is required by Node.js for a streamed body.
    duplex: "half",
  });
}

async function expectError(response: Response, status: number, code: string, message: string) {
  expect(response.status).toBe(status);
  expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("set-cookie")).toBeNull();
  // A request that fails validation is not counted (13.10).
  expect(calls).toEqual({ quota: 0, kostMl: 0 });
  const body = await response.json();
  expect(body.error.code).toBe(code);
  expect(body.error.message).toBe(message);
  return body.error as { code: string; message: string; details?: { field: string }[] };
}

describe("a body that is not valid JSON is 400 BAD_REQUEST (13.1)", () => {
  it.each([
    ["not JSON", "hai"],
    ["cut short", '{"message":"hai"'],
    ["empty", ""],
    ["JSON with a trailing comma", '{"message":"hai",}'],
  ])("%s", async (_name, body) => {
    const error = await expectError(await post(body), 400, "BAD_REQUEST", CHAT_BAD_REQUEST_MESSAGE);
    expect(error.details).toBeUndefined();
  });

  it("no body at all", async () => {
    await expectError(await post(null), 400, "BAD_REQUEST", CHAT_BAD_REQUEST_MESSAGE);
  });

  it("bytes that are not UTF-8", async () => {
    const bytes = new Uint8Array([0x7b, 0x22, 0x6d, 0x22, 0x3a, 0x22, 0xff, 0xfe, 0x22, 0x7d]);
    await expectError(await post(bytes), 400, "BAD_REQUEST", CHAT_BAD_REQUEST_MESSAGE);
  });

  it("whatever the Content-Type says", async () => {
    await expectError(
      await post("hai", { "content-type": "text/plain;charset=UTF-8" }),
      400,
      "BAD_REQUEST",
      CHAT_BAD_REQUEST_MESSAGE,
    );
  });
});

describe("a body above 64 KiB is 413 PAYLOAD_TOO_LARGE (T48)", () => {
  it("keeps the limit at 64 KiB", () => {
    expect(MAX_CHAT_BODY_BYTES).toBe(64 * 1024);
  });

  it("refuses a Content-Length above the limit", async () => {
    const body = JSON.stringify({ message: "hai", pad: "x".repeat(MAX_CHAT_BODY_BYTES) });
    await expectError(await post(body), 413, "PAYLOAD_TOO_LARGE", CHAT_TOO_LARGE_MESSAGE);
  });

  it("counts the bytes of a body without Content-Length", async () => {
    const bytes = new TextEncoder().encode(`"${"x".repeat(MAX_CHAT_BODY_BYTES - 1)}"`);
    expect(bytes.byteLength).toBe(MAX_CHAT_BODY_BYTES + 1);
    await expectError(
      await POST(streamed(new Uint8Array(bytes))),
      413,
      "PAYLOAD_TOO_LARGE",
      CHAT_TOO_LARGE_MESSAGE,
    );
  });

  it("reads a body of exactly 64 KiB", async () => {
    const message = "a".repeat(500);
    const json = JSON.stringify({ message });
    // Pad with spaces, which JSON allows between tokens.
    const bytes = new TextEncoder().encode(json + " ".repeat(MAX_CHAT_BODY_BYTES - json.length));
    expect(bytes.byteLength).toBe(MAX_CHAT_BODY_BYTES);
    const response = await POST(streamed(new Uint8Array(bytes)));
    expect(response.status).not.toBe(413);
    expect(response.status).not.toBe(400);
    expect(response.status).not.toBe(422);
  });

  it("takes the largest valid body, every character written as an escape", async () => {
    // Each emoji written as a surrogate pair escape, 12 bytes per character.
    const escaped = "\\ud83d\\ude00".repeat(500);
    const history = Array.from(
      { length: 6 },
      () => `{"role":"assistant","content":"${escaped}"}`,
    ).join(",");
    const worst = `{"message":"${escaped}","history":[${history}]}`;
    const bytes = new TextEncoder().encode(worst);
    expect(bytes.byteLength).toBeGreaterThan(42_000);
    expect(bytes.byteLength).toBeLessThanOrEqual(MAX_CHAT_BODY_BYTES);
    const response = await POST(streamed(new Uint8Array(bytes)));
    expect([400, 413, 422]).not.toContain(response.status);
  });
});

describe("a body the schema refuses is 422 VALIDATION_ERROR (13.2, 13.3)", () => {
  const history = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ role: i % 2 ? "assistant" : "user", content: `p${i}` }));

  it.each([
    ["an empty message", { message: "   " }, "message"],
    ["a message of 501 characters", { message: "a".repeat(501) }, "message"],
    ["no message", { history: [] }, "message"],
    ["a message that is not text", { message: 5 }, "message"],
    ["7 history entries", { message: "hai", history: history(7) }, "history"],
    ["a foreign role", { message: "hai", history: [{ role: "system", content: "x" }] }, "history.0.role"],
    [
      "content of 501 characters",
      { message: "hai", history: [{ role: "user", content: "a".repeat(501) }] },
      "history.0.content",
    ],
    ["an unknown field", { message: "hai", visitor_id: "x" }, "visitor_id"],
    [
      "an unknown field in an entry",
      { message: "hai", history: [{ role: "user", content: "x", uid: "1" }] },
      "history.0.uid",
    ],
    ["an array", [], "input"],
    ["null", null, "input"],
  ])("%s", async (_name, body, field) => {
    const error = await expectError(
      await post(JSON.stringify(body)),
      422,
      "VALIDATION_ERROR",
      CHAT_VALIDATION_MESSAGE,
    );
    expect(error.details?.map((entry) => entry.field)).toContain(field);
  });
});

describe("a valid body passes validation", () => {
  it.each([
    ["exactly 500 characters", { message: "a".repeat(500) }],
    ["500 characters inside spaces", { message: `  ${"a".repeat(500)}  ` }],
    ["6 history entries", { message: "hai", history: [
      { role: "user", content: "a" },
      { role: "assistant", content: "b" },
      { role: "user", content: "c" },
      { role: "assistant", content: "d" },
      { role: "user", content: "e" },
      { role: "assistant", content: "a".repeat(500) },
    ] }],
  ])("%s", async (_name, body) => {
    const response = await post(JSON.stringify(body));
    // Counted once and answered 200, never the 501 of task 44.
    expect(response.status).toBe(200);
    expect(calls).toEqual({ quota: 1, kostMl: 1 });
  });
});
