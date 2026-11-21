import { describe, expect, it } from "vitest";
import {
  chatRequestSchema,
  MAX_CHAT_CONTENT_LENGTH,
  MAX_CHAT_HISTORY,
  MAX_CHAT_MESSAGE_LENGTH,
} from "@/lib/schemas/chat";
import { toFieldErrors, UNKNOWN_FIELD_MESSAGE } from "@/lib/schemas/errors";

// The chat body schema (13.2, 13.3, docs/api-contract.md 2.2).

function fieldsOf(input: unknown): string[] {
  const parsed = chatRequestSchema.safeParse(input);
  if (parsed.success) return [];
  return toFieldErrors(parsed.error).map((entry) => entry.field);
}

const entry = (role: string, content: string) => ({ role, content });

describe("message (13.2)", () => {
  it("keeps the limits of the contract", () => {
    expect(MAX_CHAT_MESSAGE_LENGTH).toBe(500);
    expect(MAX_CHAT_HISTORY).toBe(6);
    expect(MAX_CHAT_CONTENT_LENGTH).toBe(500);
  });

  it("accepts exactly 500 characters", () => {
    const parsed = chatRequestSchema.parse({ message: "a".repeat(500) });
    expect(parsed.message).toHaveLength(500);
  });

  it("refuses 501 characters on the field message", () => {
    expect(fieldsOf({ message: "a".repeat(501) })).toEqual(["message"]);
  });

  it("counts after trimming the edges, and passes the trimmed text on", () => {
    const parsed = chatRequestSchema.parse({ message: `   ${"a".repeat(500)}\n\t ` });
    expect(parsed.message).toBe("a".repeat(500));
  });

  it.each([[""], ["   "], ["\n\t  "]])("refuses %j as empty", (message) => {
    expect(fieldsOf({ message })).toEqual(["message"]);
  });

  it("counts Unicode code points, as Zod does (T48)", () => {
    // One emoji is one code point and two UTF-16 code units.
    const emoji = "😀";
    expect(emoji).toHaveLength(2);
    expect(chatRequestSchema.safeParse({ message: emoji.repeat(500) }).success).toBe(true);
    expect(fieldsOf({ message: emoji.repeat(501) })).toEqual(["message"]);
    expect(
      chatRequestSchema.safeParse({ message: "hai", history: [entry("user", emoji.repeat(500))] })
        .success,
    ).toBe(true);
    expect(fieldsOf({ message: "hai", history: [entry("user", emoji.repeat(501))] })).toEqual([
      "history.0.content",
    ]);
  });

  it("never refuses what a text box with maxlength=500 can send", () => {
    // maxlength counts UTF-16 code units, so 500 units are at most 500 code
    // points.
    const mixed = "a😀".repeat(166) + "ab";
    expect(mixed).toHaveLength(500);
    expect(chatRequestSchema.safeParse({ message: mixed }).success).toBe(true);
  });

  it.each([[undefined], [null], [42], [["hai"]], [{ text: "hai" }]])(
    "refuses message %j",
    (message) => {
      expect(fieldsOf({ message })).toEqual(["message"]);
    },
  );

  it("gives a message that says what to fix", () => {
    const parsed = chatRequestSchema.safeParse({ message: " " });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    expect(toFieldErrors(parsed.error)).toEqual([
      { field: "message", message: "Tulis pertanyaan lebih dulu." },
    ]);
  });
});

describe("history (13.3)", () => {
  it("may be left out", () => {
    expect(chatRequestSchema.parse({ message: "hai" })).toEqual({ message: "hai" });
  });

  it("accepts 6 entries and refuses 7", () => {
    const six = Array.from({ length: 6 }, (_, i) => entry(i % 2 ? "assistant" : "user", `p${i}`));
    expect(chatRequestSchema.safeParse({ message: "hai", history: six }).success).toBe(true);
    expect(fieldsOf({ message: "hai", history: [...six, entry("user", "x")] })).toEqual(["history"]);
  });

  it.each([["system"], ["User"], ["admin"], [""]])("refuses the role %j", (role) => {
    expect(fieldsOf({ message: "hai", history: [entry(role, "x")] })).toEqual(["history.0.role"]);
  });

  it("accepts content of 500 characters and refuses 501", () => {
    expect(
      chatRequestSchema.safeParse({ message: "hai", history: [entry("user", "a".repeat(500))] })
        .success,
    ).toBe(true);
    expect(fieldsOf({ message: "hai", history: [entry("user", "a".repeat(501))] })).toEqual([
      "history.0.content",
    ]);
  });

  it("keeps the content of an entry as it was sent", () => {
    const parsed = chatRequestSchema.parse({ message: "hai", history: [entry("user", "  a  ")] });
    expect(parsed.history).toEqual([{ role: "user", content: "  a  " }]);
  });

  it.each([[null], ["teks"], [{}], [[null]], [["teks"]]])("refuses history %j", (history) => {
    expect(fieldsOf({ message: "hai", history }).length).toBeGreaterThan(0);
  });
});

describe("unknown fields (13.3, contract 1.2)", () => {
  it("refuses a field at the top", () => {
    const parsed = chatRequestSchema.safeParse({ message: "hai", visitor: "x" });
    expect(parsed.success).toBe(false);
    if (parsed.success) return;
    expect(toFieldErrors(parsed.error)).toEqual([{ field: "visitor", message: UNKNOWN_FIELD_MESSAGE }]);
  });

  it("refuses a field inside a history entry", () => {
    expect(
      fieldsOf({ message: "hai", history: [{ role: "user", content: "x", name: "Budi" }] }),
    ).toEqual(["history.0.name"]);
  });

  it.each([[null], [[]], ["hai"], [42]])("refuses a body of %j as a whole", (body) => {
    expect(fieldsOf(body)).toEqual(["input"]);
  });
});
