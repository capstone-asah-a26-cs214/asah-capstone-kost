import { randomUUID } from "node:crypto";
import { deleteApp, initializeApp, type App } from "firebase-admin/app";
import type { Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/pengelola/(panel)/indikator/unduh/route";
import { CSV_DAILY_FILTER_ROW_SOURCE, CSV_DAILY_HEADER, CSV_STATUS_HEADER } from "@/lib/indicators-csv";
import { wibDate } from "@/lib/server/day";
import { saveKostProfile } from "@/lib/server/kost-profile";
import { createRoom, setRoomStatus, updateRoom } from "@/lib/server/rooms";
import { recordVisit } from "@/lib/server/visits";
import { recordWhatsappClick } from "@/lib/server/whatsapp-clicks";
import { withShortDeadlines } from "../helpers/short-deadlines";
import { createTestAccount, sessionCookieFor } from "./auth-accounts";
import { clearEmulatorBeforeEach, EMULATOR_PROJECT_ID } from "./helpers";
import { authAt, deleteAuthApps, findClosedPort } from "./unreachable-auth";

// business-indicators Task 4 (R3.1 to R3.3, R4.1 to R4.4; BI6, BI7):
// GET /pengelola/indikator/unduh?jenis=status|harian against emulators.

const fakes = vi.hoisted(() => ({
  auth: null as Auth | null,
  db: null as Firestore | null,
}));
vi.mock("@/lib/server/firebase", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/server/firebase")>();
  return {
    ...actual,
    getAdminAuth: () => fakes.auth ?? actual.getAdminAuth(),
    getDb: () => fakes.db ?? actual.getDb(),
  };
});

const HOST = "kost.example.test";
let unreachableApp: App;
let unreachableDb: Firestore;
let closedPort: number;

beforeAll(async () => {
  closedPort = await findClosedPort();
  unreachableApp = initializeApp({ projectId: EMULATOR_PROJECT_ID }, "download-unreachable-firestore");
  const saved = process.env.FIRESTORE_EMULATOR_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `127.0.0.1:${closedPort}`;
  try {
    unreachableDb = getFirestore(unreachableApp);
  } finally {
    process.env.FIRESTORE_EMULATOR_HOST = saved;
  }
});

afterAll(async () => {
  await deleteApp(unreachableApp);
  await deleteAuthApps();
});

clearEmulatorBeforeEach();

let adminCookie = "";
let nonAdminCookie = "";
let adminEmail = "";
let adminUid = "";

beforeEach(async () => {
  fakes.auth = null;
  fakes.db = null;
  const admin = await createTestAccount({ admin: true });
  adminEmail = admin.email;
  adminUid = admin.uid;
  adminCookie = await sessionCookieFor(admin);
  nonAdminCookie = await sessionCookieFor(await createTestAccount({ admin: false }));
});

afterEach(() => {
  fakes.auth = null;
  fakes.db = null;
});

function makeGet(query: string, headers: Record<string, string> = {}): Request {
  return new Request(`https://${HOST}/pengelola/indikator/unduh${query}`, {
    method: "GET",
    headers: { host: HOST, ...headers },
  });
}

describe("GET /pengelola/indikator/unduh access control (R4.1 to R4.4; BI6)", () => {
  it("rejects missing session, forged cookie, and non-admin with 401 no-store", async () => {
    const cases: Array<Record<string, string>> = [
      {},
      { cookie: "__session=palsu" },
      { cookie: `__session=${nonAdminCookie}` },
    ];
    for (const headers of cases) {
      const res = await GET(makeGet("?jenis=status", headers));
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toMatchObject({ error: { code: "UNAUTHENTICATED" } });
    }
  });

  it("rejects foreign Origin, Origin: null, and Sec-Fetch-Site: cross-site with 403", async () => {
    const cases: Array<Record<string, string>> = [
      { origin: "https://asing.example.test", cookie: `__session=${adminCookie}` },
      { origin: "null", cookie: `__session=${adminCookie}` },
      { "sec-fetch-site": "cross-site", cookie: `__session=${adminCookie}` },
    ];
    for (const headers of cases) {
      const res = await GET(makeGet("?jenis=status", headers));
      expect(res.status).toBe(403);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
    }
  });

  it("returns 503 without clearing cookie when Authentication or Firestore is unreachable", async () => {
    fakes.auth = authAt(closedPort);
    const authRes = await withShortDeadlines(() =>
      GET(makeGet("?jenis=status", { cookie: `__session=${adminCookie}` })),
    );
    expect(authRes.status).toBe(503);
    expect(authRes.headers.get("set-cookie")).toBeNull();
    expect(authRes.headers.get("cache-control")).toBe("no-store");
    fakes.auth = null;

    fakes.db = unreachableDb;
    const dbRes = await withShortDeadlines(() =>
      GET(makeGet("?jenis=status", { cookie: `__session=${adminCookie}` })),
    );
    expect(dbRes.status).toBe(503);
    expect(dbRes.headers.get("cache-control")).toBe("no-store");
    expect(await dbRes.json()).toMatchObject({ error: { code: "SERVICE_UNAVAILABLE" } });
  });

  it("returns 422 VALIDATION_ERROR when jenis is missing or invalid (R3.3)", async () => {
    for (const query of ["", "?jenis=lain", "?jenis=STATUS"]) {
      const res = await GET(makeGet(query, { cookie: `__session=${adminCookie}` }));
      expect(res.status).toBe(422);
      expect(res.headers.get("cache-control")).toBe("no-store");
      expect(await res.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    }
  });
});

describe("GET /pengelola/indikator/unduh CSV exports (R3.1, R3.2; BI7)", () => {
  it("streams UTF-8 CSV for jenis=status with no personal data", async () => {
    await createRoom({
      code: "DL-01",
      requestId: randomUUID(),
      roomType: "AC Deluxe",
      monthlyPrice: 1_100_000,
      facilities: ["bed"],
      otherFacilities: [],
      houseLocation: "front",
      hasAc: true,
      statusSource: "manager",
      dataSource: "manager",
    });
    await updateRoom("DL-01", { verificationStatus: "verified" });
    await setRoomStatus("DL-01", "available");

    const res = await GET(
      makeGet("?jenis=status", { "sec-fetch-site": "same-origin", cookie: `__session=${adminCookie}` }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("content-disposition")).toContain(`kost-umik-susi-riwayat-status-${wibDate()}.csv`);

    const text = await res.text();
    const lines = text.trim().split("\n");
    expect(lines[0]).toBe(CSV_STATUS_HEADER);
    expect(lines).toHaveLength(4);
    expect(text).toContain("DL-01,depan,ya,created,,unconfirmed,");
    expect(text).toContain("DL-01,depan,ya,verified,draft,verified,");
    expect(text).toContain("DL-01,depan,ya,status,unconfirmed,available,");
    expect(text).toContain("+07:00,tidak,");
    expect(text).not.toContain(adminEmail);
    expect(text).not.toContain(adminUid);
  });

  it("streams UTF-8 CSV for jenis=harian with per-source rows and saringan_harian row", async () => {
    const fixedDate = new Date("2026-12-01T05:00:00.000Z");
    await recordVisit(
      {
        page: "katalog",
        source: "poster",
        filters: { ac: true, kmd: false, rumah: true, tersedia: true },
      },
      fixedDate,
    );
    await recordVisit({ page: "katalog", source: "tautan" }, fixedDate);
    await recordWhatsappClick("DL-02", fixedDate, "poster");
    await recordWhatsappClick("DL-02", fixedDate, "tautan");

    const res = await GET(makeGet("?jenis=harian", { cookie: `__session=${adminCookie}` }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(res.headers.get("content-disposition")).toContain(`kost-umik-susi-rekap-harian-${wibDate()}.csv`);

    const text = await res.text();
    const lines = text.trim().split("\n");
    expect(lines[0]).toBe(CSV_DAILY_HEADER);
    expect(lines).toContain("2026-12-01,poster,1,1,,");
    expect(lines).not.toContain("2026-12-01,label,0,0,,");
    expect(lines).toContain("2026-12-01,bagikan,0,0,,");
    expect(lines).toContain("2026-12-01,tautan,1,1,,");
    expect(lines).toContain("2026-12-01,langsung,0,0,,");
    expect(lines).toContain(`2026-12-01,${CSV_DAILY_FILTER_ROW_SOURCE},,,ac=1;kmd=0;rumah=1;tersedia=1,`);
    expect(text).not.toContain(adminEmail);
    expect(text).not.toContain(adminUid);
  });

  // owner-insights R2.6 (contract 0.22): masa_uji_coba from the kost profile.
  it("marks rows before the official data start date with masa_uji_coba=ya in both files", async () => {
    await recordVisit({ page: "katalog", source: "poster" }, new Date("2026-12-01T05:00:00.000Z"));
    await recordVisit({ page: "katalog", source: "poster" }, new Date("2026-12-02T05:00:00.000Z"));
    await saveKostProfile({
      gender: "putra",
      electricityIncluded: "tidak_diketahui",
      sharedFacilities: [],
      nearestCampus: null,
      distNearestCampusKm: null,
      officialDataFrom: "2026-12-02",
    });

    const daily = await (await GET(makeGet("?jenis=harian", { cookie: `__session=${adminCookie}` }))).text();
    const lines = daily.trim().split("\n");
    expect(lines).toContain("2026-12-01,poster,1,0,,ya");
    expect(lines).toContain("2026-12-02,poster,1,0,,tidak");

    await createRoom({
      code: "DL-03",
      requestId: randomUUID(),
      roomType: "Standar",
      monthlyPrice: 900_000,
      facilities: ["bed"],
      otherFacilities: [],
      houseLocation: "back",
      hasAc: false,
      statusSource: "manager",
      dataSource: "manager",
    });
    const status = await (await GET(makeGet("?jenis=status", { cookie: `__session=${adminCookie}` }))).text();
    // Created today (WIB), on or after 2 Dec 2026, so outside the trial period.
    expect(status.trim().split("\n")[1]).toMatch(/^DL-03,belakang,tidak,created,,unconfirmed,.*\+07:00,tidak,tidak$/);
  });
});
