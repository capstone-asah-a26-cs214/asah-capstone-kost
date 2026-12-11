import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import {
  OWNER_SUMMARY_MAINTENANCE_TITLE,
  OWNER_SUMMARY_NO_MAINTENANCE_TEXT,
  OwnerSummaryView,
} from "@/components/owner-summary/owner-summary-view";
import { PRIVATE_MASK, redactChatAnswer } from "@/lib/chat-answer-redact";
import {
  daysBetween,
  formatAverageDays,
  summarizeMaintenanceMonth,
  summarizeOpenMaintenance,
  type OpenMaintenanceSummary,
} from "@/lib/maintenance-summary";
import { buildAttentionItems, MAINTENANCE_FAILED_TEXT } from "@/lib/panel-attention";
import { SETTLED_FAILED, settledOk } from "@/lib/settled";
import { computeOwnerSummary, parseSummaryMonth } from "@/lib/owner-summary";
import { containsPrivateContact } from "@/lib/private-contact";
import { toFieldErrors } from "@/lib/schemas/errors";
import {
  createMaintenanceLogSchema,
  filterMaintenanceLogs,
  MAINTENANCE_CATEGORY_OPTIONS,
  MAINTENANCE_DONE_DAY_FUTURE_MESSAGE,
  MAINTENANCE_DONE_DAY_MESSAGE,
  MAINTENANCE_LOCATION_MESSAGE,
  MAINTENANCE_PRIVATE_CONTACT_MESSAGE,
  MAINTENANCE_REPORTED_DAY_FUTURE_MESSAGE,
  MAINTENANCE_ROUTE,
  maintenanceFilterHref,
  maintenanceLocationLabel,
  parseMaintenanceFilter,
  todayWibDay,
  updateMaintenanceStatusSchema,
  type MaintenanceLog,
} from "@/lib/schemas/maintenance-log";
import { SIDE_MENU_ITEMS } from "@/lib/panel-nav";
import { summarizeDashboard } from "@/lib/server/room-dashboard";
import { webRoot } from "./helpers/repo-files";

// Spec maintenance-log (keputusan pemilik repo 8 Desember 2026): schemas,
// filters, summaries, and views of the room maintenance notes. Every number,
// email, and note here is fake.

const NOW = new Date("2026-12-08T05:00:00.000Z"); // 8 Dec 2026, 12:00 WIB

function log(overrides: Partial<MaintenanceLog> = {}): MaintenanceLog {
  return {
    id: "m1",
    location: "A-01",
    category: "electricity",
    note: "Lampu kamar mandi mati.",
    status: "reported",
    reportedDay: "2026-12-01",
    doneDay: null,
    createdAt: "2026-12-01T03:00:00.000Z",
    updatedAt: "2026-12-01T03:00:00.000Z",
    ...overrides,
  };
}

function messagesOf(result: { success: boolean; error?: Parameters<typeof toFieldErrors>[0] }) {
  return result.success || !result.error ? [] : toFieldErrors(result.error).map((item) => item.message);
}

describe("containsPrivateContact (R2.1)", () => {
  it.each([
    "hubungi 081234567890",
    "nomor 0812-3456-7890 ya",
    "WA +62 812 3456 7890",
    "0812.3456.789",
    "kirim ke tukang@contoh.test",
  ])("finds %s", (text) => {
    expect(containsPrivateContact(text)).toBe(true);
    // Calling twice gives the same answer: no shared regex state.
    expect(containsPrivateContact(text)).toBe(true);
  });

  it.each(["Lampu kamar A-01 mati", "Harga Rp700.000", "Kran bocor sejak 2 hari", "Token 12345678"])(
    "leaves %s",
    (text) => {
      expect(containsPrivateContact(text)).toBe(false);
    },
  );

  it("keeps the chatbot answer mask unchanged", () => {
    expect(redactChatAnswer("Hubungi 0812-3456-7890 atau a@b.co, harga Rp700.000.", null)).toBe(
      `Hubungi ${PRIVATE_MASK} atau ${PRIVATE_MASK}, harga Rp700.000.`,
    );
  });
});

describe("createMaintenanceLogSchema (R1, R2)", () => {
  const today = todayWibDay();
  const valid = { location: "a-01", category: "water", note: "  Kran bocor.  ", reportedDay: today };

  it("accepts a valid note and tidies location and note", () => {
    const parsed = createMaintenanceLogSchema.parse(valid);
    expect(parsed).toEqual({ location: "A-01", category: "water", note: "Kran bocor.", reportedDay: today });
    expect(createMaintenanceLogSchema.parse({ ...valid, location: "shared" }).location).toBe("shared");
  });

  it("rejects phone numbers and emails with an explaining message", () => {
    for (const note of ["Penghuni minta ditelepon 081234567890", "kabari budi@contoh.test"]) {
      expect(messagesOf(createMaintenanceLogSchema.safeParse({ ...valid, note }))).toContain(
        MAINTENANCE_PRIVATE_CONTACT_MESSAGE,
      );
    }
  });

  it("accepts 200 characters and rejects 201 or empty", () => {
    expect(createMaintenanceLogSchema.safeParse({ ...valid, note: "a".repeat(200) }).success).toBe(true);
    expect(createMaintenanceLogSchema.safeParse({ ...valid, note: "a".repeat(201) }).success).toBe(false);
    expect(createMaintenanceLogSchema.safeParse({ ...valid, note: "   " }).success).toBe(false);
  });

  it("rejects unknown categories, bad locations, future or invalid dates, and extra fields", () => {
    expect(createMaintenanceLogSchema.safeParse({ ...valid, category: "roof" }).success).toBe(false);
    expect(messagesOf(createMaintenanceLogSchema.safeParse({ ...valid, location: "kamar 1" }))).toContain(
      MAINTENANCE_LOCATION_MESSAGE,
    );
    expect(createMaintenanceLogSchema.safeParse({ ...valid, location: "" }).success).toBe(false);
    expect(messagesOf(createMaintenanceLogSchema.safeParse({ ...valid, reportedDay: "2099-01-01" }))).toContain(
      MAINTENANCE_REPORTED_DAY_FUTURE_MESSAGE,
    );
    expect(createMaintenanceLogSchema.safeParse({ ...valid, reportedDay: "2026-02-30" }).success).toBe(false);
    expect(createMaintenanceLogSchema.safeParse({ ...valid, tenantName: "Budi" }).success).toBe(false);
    expect(createMaintenanceLogSchema.safeParse({ ...valid, cost: 50000 }).success).toBe(false);
  });

  it("has no field for a tenant name, contact, or cost (R1.7)", () => {
    expect(Object.keys(createMaintenanceLogSchema.shape).sort()).toEqual(["category", "location", "note", "reportedDay"]);
  });
});

describe("updateMaintenanceStatusSchema (R3)", () => {
  it("needs a valid, not future done date only for done", () => {
    expect(updateMaintenanceStatusSchema.parse({ id: "m1", status: "done", doneDay: "2026-12-02" })).toEqual({
      id: "m1",
      status: "done",
      doneDay: "2026-12-02",
    });
    expect(messagesOf(updateMaintenanceStatusSchema.safeParse({ id: "m1", status: "done" }))).toContain(
      MAINTENANCE_DONE_DAY_MESSAGE,
    );
    expect(
      messagesOf(updateMaintenanceStatusSchema.safeParse({ id: "m1", status: "done", doneDay: "2099-01-01" })),
    ).toContain(MAINTENANCE_DONE_DAY_FUTURE_MESSAGE);
  });

  it("clears the done date for the other statuses (R3.4)", () => {
    expect(updateMaintenanceStatusSchema.parse({ id: "m1", status: "in_progress", doneDay: "2026-12-02" })).toEqual({
      id: "m1",
      status: "in_progress",
      doneDay: null,
    });
    expect(updateMaintenanceStatusSchema.safeParse({ id: "a/b", status: "reported" }).success).toBe(false);
    expect(updateMaintenanceStatusSchema.safeParse({ id: "m1", status: "closed" }).success).toBe(false);
  });
});

describe("parseMaintenanceFilter and filterMaintenanceLogs (R4.2, R4.3)", () => {
  const logs = [
    log({ id: "a", status: "reported", location: "A-01" }),
    log({ id: "b", status: "in_progress", location: "shared" }),
    log({ id: "c", status: "done", location: "A-01", doneDay: "2026-12-03" }),
  ];

  it("reads known values and falls back to all with a note", () => {
    expect(parseMaintenanceFilter({})).toEqual({ status: "semua", location: "semua", invalid: false });
    expect(parseMaintenanceFilter({ status: "belum-selesai", lokasi: "a-01" })).toEqual({
      status: "belum-selesai",
      location: "A-01",
      invalid: false,
    });
    expect(parseMaintenanceFilter({ status: "rusak", lokasi: "area-bersama" })).toEqual({
      status: "semua",
      location: "area-bersama",
      invalid: true,
    });
    expect(parseMaintenanceFilter({ lokasi: "kamar 1" }).invalid).toBe(true);
  });

  it("filters by status and location", () => {
    const ids = (status: string, location: string) =>
      filterMaintenanceLogs(logs, parseMaintenanceFilter({ status, lokasi: location })).map((item) => item.id);
    expect(ids("semua", "semua")).toEqual(["a", "b", "c"]);
    expect(ids("belum-selesai", "semua")).toEqual(["a", "b"]);
    expect(ids("selesai", "semua")).toEqual(["c"]);
    expect(ids("semua", "area-bersama")).toEqual(["b"]);
    expect(ids("dilaporkan", "A-01")).toEqual(["a"]);
    expect(ids("semua", "B-09")).toEqual([]);
  });

  it("builds filter links", () => {
    expect(maintenanceFilterHref({})).toBe(MAINTENANCE_ROUTE);
    expect(maintenanceFilterHref({ status: "belum-selesai" })).toBe(`${MAINTENANCE_ROUTE}?status=belum-selesai`);
    expect(maintenanceLocationLabel("shared")).toBe("Area bersama");
    expect(maintenanceLocationLabel("A-01")).toBe("Kamar A-01");
  });
});

describe("summaries (R6.1, R7.1)", () => {
  it("counts open notes and lists the oldest three with their age", () => {
    const summary = summarizeOpenMaintenance(
      [
        log({ id: "a", reportedDay: "2026-12-05" }),
        log({ id: "b", reportedDay: "2026-11-20", status: "in_progress" }),
        log({ id: "c", reportedDay: "2026-12-07", location: "shared", category: "water" }),
        log({ id: "d", reportedDay: "2026-12-06" }),
        log({ id: "e", reportedDay: "2026-10-01", status: "done", doneDay: "2026-10-02" }),
      ],
      "2026-12-08",
    );
    expect(summary.count).toBe(4);
    expect(summary.oldest.map((row) => [row.id, row.days])).toEqual([
      ["b", 18],
      ["a", 3],
      ["d", 2],
    ]);
  });

  it("counts received and done per month with average days, once per record", () => {
    const records = [
      log({ id: "a", category: "electricity", reportedDay: "2026-11-02", status: "done", doneDay: "2026-11-03" }),
      log({ id: "b", category: "electricity", reportedDay: "2026-11-10", status: "done", doneDay: "2026-11-12" }),
      log({ id: "c", category: "water", reportedDay: "2026-11-28" }),
      log({ id: "d", category: "water", reportedDay: "2026-10-30", status: "done", doneDay: "2026-11-01" }),
      log({ id: "e", category: "internet", reportedDay: "2026-12-01" }),
    ];
    const summary = summarizeMaintenanceMonth([...records, records[0]], { start: "2026-11-01", end: "2026-11-30" });
    expect(summary.received).toBe(3);
    expect(summary.done).toBe(3);
    expect(summary.rows).toEqual([
      { category: "electricity", label: "Listrik", received: 2, done: 2, averageDays: 1.5 },
      { category: "water", label: "Air", received: 1, done: 1, averageDays: 2 },
    ]);
    expect(formatAverageDays(1.5)).toBe("1,5");
    expect(formatAverageDays(2)).toBe("2,0");
    expect(daysBetween("2026-12-08", "2026-12-01")).toBe(0);
  });

  it("follows the category order of the closed list", () => {
    expect(MAINTENANCE_CATEGORY_OPTIONS.map((option) => option.label)).toEqual([
      "Listrik",
      "Air",
      "Kamar mandi",
      "Perabot",
      "Pintu/kunci",
      "Internet",
      "Lainnya",
    ]);
  });
});

describe("views (R6, R7)", () => {
  const dashboard = summarizeDashboard([], NOW);

  // panel-figma-v4 R8.1 (K7) replaced the maintenance card of the dashboard
  // with item (2) of "Perlu perhatian": the number of open notes, linked to
  // the open filter, no item when there is none, and its own failure item.
  // The rows of the oldest notes stay on /pengelola/perawatan.
  it("shows the open notes as an item of Perlu perhatian, none when there are none, and a failed item (panel-figma-v4 R8.2, R8.7)", () => {
    const render = (maintenance: OpenMaintenanceSummary | null) =>
      renderToStaticMarkup(
        createElement(DashboardView, {
          summary: dashboard,
          extras: {
            maintenance: maintenance === null ? SETTLED_FAILED : settledOk(maintenance),
            faqDrafts: settledOk(0),
            profile: settledOk({ officialDataFrom: "2026-11-01" }),
            whatsappClicks: settledOk({ total: 0, period: { start: "2026-11-09", end: "2026-12-08", days: 30 } }),
            // Not under test here (panel-figma-v4 Task 7 card).
            mostAsked: SETTLED_FAILED,
          },
          recentRooms: [],
        }),
      );
    const html = render(summarizeOpenMaintenance([log({ id: "a", location: "shared", category: "water" })], "2026-12-08"));
    expect(html).toContain("1 catatan perawatan belum selesai");
    expect(html).toMatch(/data-kind="maintenance"[^>]*href="\/pengelola\/perawatan\?status=belum-selesai"/);
    expect(html).not.toContain("Lampu kamar mandi mati.");

    expect(render({ count: 0, oldest: [] })).not.toContain('data-kind="maintenance"');
    const failed = render(null);
    expect(failed).toContain(MAINTENANCE_FAILED_TEXT);
    expect(failed).toContain("Ringkasan kamar");
  });

  it("shows the summary section with averages and no money, or the empty sentence", () => {
    const NOVEMBER = parseSummaryMonth({ bulan: "2026-11" }, NOW);
    const base = { rooms: [], events: [], visitDays: [], clickDays: [], chatEvents: [], officialDataFrom: null };
    const summary = computeOwnerSummary(
      {
        ...base,
        maintenanceLogs: [
          log({ id: "a", reportedDay: "2026-11-02", status: "done", doneDay: "2026-11-05" }),
          log({ id: "b", reportedDay: "2026-11-20", category: "door_lock" }),
        ],
      },
      NOVEMBER,
    );
    const html = renderToStaticMarkup(createElement(OwnerSummaryView, { summary }));
    expect(html).toContain(OWNER_SUMMARY_MAINTENANCE_TITLE);
    expect(html).toContain("1 masuk, 1 selesai, rata-rata 3,0 hari sampai selesai");
    expect(html).toContain("Pintu/kunci");
    expect(html).not.toMatch(/Rp|rupiah|biaya|bayar/i);

    const empty = renderToStaticMarkup(createElement(OwnerSummaryView, { summary: computeOwnerSummary(base, NOVEMBER) }));
    expect(empty).toContain(OWNER_SUMMARY_NO_MAINTENANCE_TEXT);
  });
});

describe("source guards (R4.7, R8)", () => {
  const read = (file: string) => readFileSync(path.join(webRoot, file), "utf8");

  // panel-figma-v4 R5.6 (K10): the panel header and the dashboard links are
  // gone; the navigation list (lib/panel-nav.ts) marks the page as not
  // prefetched, the navigation and Lainnya pass that on. R8.3: the item of
  // "Perlu perhatian" is not prefetched either, and the card passes that on.
  it("does not prefetch the maintenance page", () => {
    const item = SIDE_MENU_ITEMS.find((entry) => entry.href === MAINTENANCE_ROUTE);
    expect(item?.prefetch).toBe(false);
    for (const file of [
      "components/panel/panel-nav.tsx",
      "app/pengelola/(panel)/lainnya/page.tsx",
      "components/dashboard/attention-card.tsx",
    ]) {
      expect(read(file), file).toMatch(/prefetch=\{item\.prefetch\}/);
    }
    const [maintenance] = buildAttentionItems({
      summary: summarizeDashboard([], NOW),
      maintenance: settledOk({ count: 1 }),
      faqDrafts: settledOk(0),
      profile: settledOk({ officialDataFrom: "2026-11-01" }),
    });
    expect(maintenance.href.startsWith(MAINTENANCE_ROUTE)).toBe(true);
    expect(maintenance.prefetch).toBe(false);
  });

  it("stores no tenant or cost field and never logs the note", () => {
    const source = read("lib/server/maintenance-logs.ts");
    const start = source.indexOf("ref.create({");
    expect(start).toBeGreaterThan(0);
    const doc = source.slice(start, source.indexOf("}),", start));
    expect(doc).not.toMatch(/tenant|penghuni|name|phone|contact|cost|price|biaya/i);
    expect(source).not.toMatch(/console\./);
  });

  it("is not used by public pages, the sitemap, or the kost-ml client", () => {
    const files = [
      "app/(public)/page.tsx",
      "app/(public)/kamar/[code]/page.tsx",
      "app/(public)/biaya-dan-aturan/page.tsx",
      "app/sitemap.ts",
      "lib/server/ml-client.ts",
      "app/api/chat/route.ts",
    ];
    for (const file of files) {
      expect(read(file), file).not.toMatch(/maintenance/i);
    }
  });
});
