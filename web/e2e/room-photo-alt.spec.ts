import { expect, test } from "@playwright/test";
import { SERVERS, serverUrl, USER_AGENTS } from "./env";
import { clearFirestore, headOf, metaContent, seedPhoto, seedRoom, unescapeHtml } from "./helpers";

// room-management task 4: the alternative text of the cover photo on the
// public room page at 360 px and in the link preview (R7.10). Made-up rooms:
//   E2E-ALT     a cover photo with its own text
//   E2E-TANPA   a cover photo without text

test.beforeEach(async () => {
  await clearFirestore();
  const withText = await seedPhoto("E2E-ALT", "e2e-alt-1");
  await seedRoom("E2E-ALT", { photos: [{ ...withText, altText: "Kamar dengan jendela besar" }] });
  await seedRoom("E2E-TANPA", { photos: [await seedPhoto("E2E-TANPA", "e2e-tanpa-1")] });
});

test.describe("alternative text of the cover photo (R7.10)", () => {
  for (const [code, photoId, expected] of [
    ["E2E-ALT", "e2e-alt-1", "Kamar dengan jendela besar"],
    ["E2E-TANPA", "e2e-tanpa-1", "Foto kamar E2E-TANPA"],
  ] as const) {
    test(`is "${expected}" on the room page at 360 px and in the link preview`, async ({ page, request }) => {
      await page.goto(`/kamar/${code}`);
      const photo = page.locator(`img[src*="/foto/${code}/${photoId}/large.webp"]`);
      await expect(photo).toHaveAttribute("alt", expected);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

      const response = await request.get(`${serverUrl(SERVERS[0].port)}/kamar/${code}`, {
        headers: { "User-Agent": USER_AGENTS.whatsapp },
      });
      const head = headOf(await response.text());
      expect(unescapeHtml(metaContent(head, "property", "og:image:alt") ?? "")).toBe(expected);
    });
  }
});
