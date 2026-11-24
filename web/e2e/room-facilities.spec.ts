import { expect, test, type Page } from "@playwright/test";
import { FieldValue } from "firebase-admin/firestore";
import { SERVERS, serverUrl, USER_AGENTS } from "./env";
import { clearFirestore, headOf, metaContent, seedRoom, unescapeHtml, updateRoomDocument } from "./helpers";

// room-management task 2: the facilities on the public room page at 360 px,
// for a room in the new shape and for documents from before the change
// (R11.4, R11.8, R11.9; K9, K11). Made-up rooms:
//   E2E-BARU   keys and other facilities, with AC
//   E2E-LAMA   old free text that also writes "AC" and " ac ", with AC
//   E2E-LAMA2  old free text with "AC", without AC

test.beforeEach(async () => {
  await clearFirestore();
  await seedRoom("E2E-BARU", { facilities: ["wifi", "bed"], otherFacilities: ["Rak buku"], hasAc: true });
  // The repository no longer writes the old shape, so the seeded room is
  // turned into one: free text in facilities, no otherFacilities.
  await seedRoom("E2E-LAMA", { hasAc: true });
  await updateRoomDocument("E2E-LAMA", { facilities: ["Kasur", "AC", " ac ", "Rak sepatu"], otherFacilities: FieldValue.delete() });
  await seedRoom("E2E-LAMA2", { hasAc: false });
  await updateRoomDocument("E2E-LAMA2", { facilities: ["AC", "Lemari"], otherFacilities: FieldValue.delete() });
});

// The facts of the room page (public-catalog task 9): the "Letak" and
// "Pendingin" boxes, and every facility of the "Fasilitas" card, joined as
// the old page wrote them.
async function facts(page: Page): Promise<Record<string, string>> {
  const boxes = await page.locator("dl").evaluate((list) => {
    const result: Record<string, string> = {};
    for (const term of Array.from(list.querySelectorAll("dt"))) {
      result[term.textContent ?? ""] = term.nextElementSibling?.textContent ?? "";
    }
    return result;
  });
  const facilities = await page.getByTestId("facility").allInnerTexts();
  return { ...boxes, Fasilitas: facilities.join(", ") };
}

// Every "AC" as a word on the page body, in any case.
async function acWords(page: Page): Promise<number> {
  const text = await page.locator("main").innerText();
  return (text.match(/\bac\b/gi) ?? []).length;
}

async function expectNoSidewaysScroll(page: Page): Promise<void> {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
}

test.describe("facilities on the public room page at 360 px", () => {
  test("a new room shows the labels, then its other facilities, and AC once", async ({ page }) => {
    await page.goto("/kamar/E2E-BARU");
    await expect(page.getByRole("heading", { name: /Kamar E2E-BARU/ })).toBeVisible();
    expect(await facts(page)).toMatchObject({ Pendingin: "AC", Fasilitas: "Kasur, Wi-Fi, Rak buku" });
    expect(await acWords(page)).toBe(1);
    await expect(page.locator("main")).not.toContainText("wifi");
    await expectNoSidewaysScroll(page);
  });

  test("an old document shows its text without AC, and AC only from hasAc (R11.8, R11.9)", async ({ page }) => {
    const response = await page.goto("/kamar/E2E-LAMA");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: /Kamar E2E-LAMA/ })).toBeVisible();
    expect(await facts(page)).toMatchObject({ Pendingin: "AC", Fasilitas: "Kasur, Rak sepatu" });
    expect(await acWords(page)).toBe(1);
    await expectNoSidewaysScroll(page);
    await page.screenshot({ path: test.info().outputPath("kamar-e2e-lama-360.png"), fullPage: true });
  });

  test("an old document with AC as text but without AC says no AC, once", async ({ page }) => {
    await page.goto("/kamar/E2E-LAMA2");
    await expect(page.getByRole("heading", { name: /Kamar E2E-LAMA2/ })).toBeVisible();
    expect(await facts(page)).toMatchObject({ Pendingin: "Tanpa AC", Fasilitas: "Lemari" });
    expect(await acWords(page)).toBe(1);
    await expectNoSidewaysScroll(page);
  });

  test("the link preview names AC once and lists the facilities without it", async ({ request }) => {
    for (const [code, expected] of [
      ["E2E-LAMA", "ber-AC. Fasilitas: Kasur, Rak sepatu."],
      ["E2E-LAMA2", "tanpa AC. Fasilitas: Lemari."],
    ] as const) {
      const response = await request.get(`${serverUrl(SERVERS[0].port)}/kamar/${code}`, {
        headers: { "User-Agent": USER_AGENTS.whatsapp },
      });
      expect(response.status()).toBe(200);
      const description = unescapeHtml(metaContent(headOf(await response.text()), "name", "description") ?? "");
      expect(description, code).toContain(expected);
      expect((description.match(/\bac\b/gi) ?? []).length, code).toBe(1);
    }
  });
});
