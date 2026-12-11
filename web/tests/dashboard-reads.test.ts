import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardView, WHATSAPP_CLICKS_FAILED_TEXT } from "@/components/dashboard/dashboard-view";
import { FAQ_FAILED_TEXT, MAINTENANCE_FAILED_TEXT, PROFILE_FAILED_TEXT } from "@/lib/panel-attention";
import { DASHBOARD_READERS, readDashboardExtras, settle, type DashboardReaders } from "@/lib/server/dashboard-reads";
import { AppError } from "@/lib/server/errors";
import { summarizeDashboard } from "@/lib/server/room-dashboard";

// panel-figma-v4 Task 6 (R7.4, R7.5, R8.7; K8; [turunan PF18]): the extra
// reads of the dashboard settle one by one. The emulator cannot fail one
// collection only, so a failing source is a fake reader here, and the whole
// dashboard is rendered with the result.

const NOW = new Date("2026-11-24T05:00:00.000Z");
const down = () => Promise.reject(new AppError("SERVICE_UNAVAILABLE", "Firestore tidak bisa dihubungi."));

const READERS: DashboardReaders = {
  openMaintenance: async () => [],
  faqEntries: async () => [
    {
      id: "f1",
      topic: "listrik",
      question: "Contoh?",
      answer: "Contoh.",
      status: "draft",
      active: true,
      sourceNote: "",
      updatedAt: null,
    },
  ] as Awaited<ReturnType<DashboardReaders["faqEntries"]>>,
  kostProfile: async () => null,
  whatsappClickDays: async () => [
    { day: "2026-11-23", bySource: { poster: 2 } },
    { day: "2026-11-24", bySource: { langsung: 1 } },
  ],
};

describe("settle (R7.5, [turunan PF18])", () => {
  it("keeps the value of a read that worked", async () => {
    expect(await settle(async () => 3)).toEqual({ ok: true, value: 3 });
  });

  it("turns Firestore out of reach into a failure of that read only", async () => {
    expect(await settle(down)).toEqual({ ok: false });
  });

  it("passes any other error on to the error page", async () => {
    await expect(settle(() => Promise.reject(new Error("bug")))).rejects.toThrow("bug");
    await expect(settle(() => Promise.reject(new AppError("VALIDATION_ERROR", "salah")))).rejects.toThrow("salah");
  });
});

describe("readDashboardExtras (R7.3, R7.4)", () => {
  it("uses the real data sources by default", () => {
    expect(Object.keys(DASHBOARD_READERS).sort()).toEqual(["faqEntries", "kostProfile", "openMaintenance", "whatsappClickDays"]);
  });

  it("reads every source once, with the 30-day window ending today (WIB)", async () => {
    const calls: string[] = [];
    const counted: DashboardReaders = {
      openMaintenance: async () => (calls.push("openMaintenance"), READERS.openMaintenance()),
      faqEntries: async () => (calls.push("faqEntries"), READERS.faqEntries()),
      kostProfile: async () => (calls.push("kostProfile"), READERS.kostProfile()),
      whatsappClickDays: async (now) => (calls.push(`whatsappClickDays ${now?.toISOString()}`), READERS.whatsappClickDays(now)),
    };
    const extras = await readDashboardExtras(NOW, counted);
    expect(calls.sort()).toEqual(["faqEntries", "kostProfile", "openMaintenance", `whatsappClickDays ${NOW.toISOString()}`]);
    expect(extras).toEqual({
      maintenance: { ok: true, value: { count: 0, oldest: [] } },
      faqDrafts: { ok: true, value: 1 },
      profile: { ok: true, value: null },
      whatsappClicks: { ok: true, value: { total: 3, period: { start: "2026-10-26", end: "2026-11-24", days: 30 } } },
    });
  });

  it.each([
    ["openMaintenance", "maintenance", MAINTENANCE_FAILED_TEXT],
    ["faqEntries", "faqDrafts", FAQ_FAILED_TEXT],
    ["kostProfile", "profile", PROFILE_FAILED_TEXT],
    ["whatsappClickDays", "whatsappClicks", WHATSAPP_CLICKS_FAILED_TEXT],
  ] as const)("a failing %s fails only %s, and the whole dashboard still renders with its own message", async (reader, key, text) => {
    const extras = await readDashboardExtras(NOW, { ...READERS, [reader]: down });
    for (const [name, outcome] of Object.entries(extras)) expect(outcome.ok, name).toBe(name !== key);

    const html = renderToStaticMarkup(
      createElement(DashboardView, { summary: summarizeDashboard([], NOW), extras }),
    );
    expect(html).toContain(text);
    expect(html.match(/data-testid="room-count"/g)).toHaveLength(3);
    expect(html).toContain('data-testid="room-total"');
    expect(html).toContain('data-testid="attention-card"');
    expect(html).toContain('data-testid="whatsapp-clicks-card"');
  });
});
