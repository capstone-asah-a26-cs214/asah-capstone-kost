import { afterEach, describe, expect, it, vi } from "vitest";
import { readAuditResults, type AuditItem } from "@/lib/schemas/answer-audit";
import { auditAnswers } from "@/lib/server/answer-audit";
import { AppError } from "@/lib/server/errors";
import { auditKostMlAnswers } from "@/lib/server/ml-client";
import { listAdminFaqEntries } from "@/lib/server/faq";

vi.mock("@/lib/server/faq", () => ({ listAdminFaqEntries: vi.fn() }));

const faq: AuditItem = {
  answer: "Anjing boleh dibawa.",
  sources: [{ kind: "faq", topic: "hewan", text: "Hewan boleh kecuali anjing." }],
};
const result = { label: "review", topic: "pets", source_index: 0 };
const settings = { baseUrl: "http://127.0.0.1:3190", timeoutMs: 2000 };

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("private audit boundary", () => {
  it("accepts only results tied to the matching source, topic and item", () => {
    expect(readAuditResults([faq], { results: [result] })).toEqual([result]);
    for (const results of [
      [], [result, result], [{ ...result, source_index: 1 }], [{ ...result, topic: "curfew" }],
      [{ ...result, topic: "status" }], [{ ...result, text: "extra" }], [{ ...result, label: "insufficient" }],
    ]) {
      expect(readAuditResults([faq], { results })).toBeNull();
    }
  });

  it("does not send invalid items and degrades on a broken or absent service", async () => {
    const fetcher = vi.fn()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(new Response("{}", { status: 503 }))
      .mockResolvedValueOnce(new Response("{"))
      .mockResolvedValueOnce(Response.json({ results: [result] }));
    vi.stubGlobal("fetch", fetcher);
    expect(await auditKostMlAnswers([faq], { ...settings, baseUrl: null })).toBeNull();
    expect(await auditKostMlAnswers([], settings)).toBeNull();
    expect(await auditKostMlAnswers(Array(51).fill(faq), settings)).toBeNull();
    expect(await auditKostMlAnswers([{ ...faq, answer: " " }], settings)).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
    for (let attempt = 0; attempt < 3; attempt++) {
      expect(await auditKostMlAnswers([faq], settings)).toBeNull();
    }
    expect(await auditKostMlAnswers([faq], settings)).toEqual([result]);
    expect(fetcher).toHaveBeenCalledWith(settings.baseUrl + "/audit-answer", expect.objectContaining({
      cache: "no-store", method: "POST", redirect: "error", body: JSON.stringify({ items: [faq] }),
    }));
  });

  it("never reads facts for empty history and reports a failure reading sources separately", async () => {
    expect(await auditAnswers([])).toEqual({ rows: [], unavailable: false });
    expect(listAdminFaqEntries).not.toHaveBeenCalled();
    vi.mocked(listAdminFaqEntries).mockRejectedValueOnce(new AppError("SERVICE_UNAVAILABLE", "offline"));
    expect(await auditAnswers([{
      id: "UJI", text: "Jawaban uji", replyType: "answer", answerPath: "retrieval",
      sourceIds: ["faq:UJI"], day: "2026-12-01", createdAt: "2026-12-01T12:00:00Z",
    }])).toEqual({ rows: [{ label: "unavailable" }], unavailable: true });
  });
});
