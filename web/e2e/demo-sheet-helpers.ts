import { expect, test, type Page } from "@playwright/test";
import { expectPanelNavigationHidden } from "./panel-helpers";

export async function expectDemoSheet(page: Page, name: string) {
  await page.setViewportSize({ width: 702, height: 1031 });
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.fonts.ready);
  const sheet = page.getByTestId("demo-sheet");
  await expectPanelNavigationHidden(page);
  await expect(sheet.getByText("Data simulasi", { exact: true })).toBeVisible();
  await expect(sheet.getByText("SIMULASI — bukan data usaha Kost Umik Susi")).toBeVisible();
  await expect(sheet.locator("nav")).toBeHidden();
  const pdf = await page.pdf({
    path: test.info().outputPath(name + ".pdf"), format: "A4", preferCSSPageSize: true, printBackground: true,
  });
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page(?![s\w])/g)).toHaveLength(1);
  expect(await sheet.evaluate((root) => [...root.querySelectorAll("*")].filter((el) => {
    if (!el.getClientRects().length) return false;
    const style = getComputedStyle(el);
    return parseFloat(style.fontSize) < 12 || style.color !== "rgb(0, 0, 0)" ||
      (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1);
  }).map((el) => el.tagName + " " + el.className))).toEqual([]);
  await page.emulateMedia({ media: "screen" });
  await page.setViewportSize({ width: 360, height: 780 });
}
