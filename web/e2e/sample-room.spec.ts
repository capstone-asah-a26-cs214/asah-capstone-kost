import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { SERVER_ENV, SERVERS, serverUrl, USER_AGENTS } from "./env";
import { clearFirestore, headOf, metaContent, unescapeHtml } from "./helpers";

// Task 21: `npm run seed-sample-room` against the emulators, then the room
// page as a phone shows it (22.9, 18.4). The photo is made here; it is not a
// photo of Kost Umik Susi.

const webDir = path.resolve(__dirname, "..");
const CODE = "CONTOH-01";

// The arguments of `npm run seed-sample-room` after "node", with an empty
// env file in place of web/.env.local, so the file of this machine is never
// read here ([turunan] T67).
function seedArgs(): string[] {
  const pkg = JSON.parse(readFileSync(path.join(webDir, "package.json"), "utf8")) as { scripts: Record<string, string> };
  const [program, ...args] = pkg.scripts["seed-sample-room"].split(/\s+/);
  expect(program).toBe("node");
  const envFile = test.info().outputPath("env-kosong");
  writeFileSync(envFile, "");
  return args.map((arg) => (arg === "--env-file-if-exists=.env.local" ? `--env-file-if-exists=${envFile}` : arg));
}

function seedSampleRoom(photo: string): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      [...seedArgs(), "--photo", photo],
      {
        cwd: webDir,
        env: { ...process.env, ...SERVER_ENV, PUBLIC_BASE_URL: SERVERS[0].publicBaseUrl },
      },
    );
    let output = "";
    child.stdout.on("data", (chunk) => (output += chunk));
    child.stderr.on("data", (chunk) => (output += chunk));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, output }));
    child.stdin.end("ya\n");
  });
}

test("the sample room written by the script shows its label and photo at 360 px", async ({ page, request }) => {
  await clearFirestore();
  const photo = test.info().outputPath("foto-contoh.jpg");
  writeFileSync(
    photo,
    await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#8f5a2f" } })
      .jpeg()
      .toBuffer(),
  );
  const run = await seedSampleRoom(photo);
  expect(run.code, run.output).toBe(0);

  const response = await page.goto(`/kamar/${CODE}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: `Kamar ${CODE}` })).toBeVisible();
  // public-figma-v4 Task 11 (design.md 6.5 [asumsi Task 11] (e)): below
  // 1024 px the price shows in the bar; the summary keeps the same text.
  await expect(page.getByTestId("whatsapp-bar-price")).toHaveText("Rp750.000");
  await expect(page.getByTestId("whatsapp-bar-price")).toBeVisible();
  await expect(page.getByTestId("room-price")).toHaveText("Rp750.000 per bulan");
  await expect(page.getByText("Data simulasi, bukan data Kost Umik Susi.").first()).toBeVisible();
  await expect(page.getByText("Status hunian simulasi.")).toBeVisible();

  const image = page.locator(`img[src*="/foto/${CODE}/"][src$="/large.webp"]`);
  await image.scrollIntoViewIfNeeded();
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBeGreaterThan(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.screenshot({ path: test.info().outputPath("contoh-01-360.png"), fullPage: true });

  const crawl = await request.get(`${serverUrl(SERVERS[0].port)}/kamar/${CODE}`, {
    headers: { "User-Agent": USER_AGENTS.whatsapp },
  });
  const head = headOf(await crawl.text());
  expect(unescapeHtml(metaContent(head, "name", "description") ?? "")).toMatch(
    /^Rp750\.000 per bulan\..*Data simulasi, bukan data Kost Umik Susi\.$/,
  );
  expect(metaContent(head, "property", "og:image")).toMatch(
    new RegExp(`^${SERVERS[0].publicBaseUrl.replace(/[.]/g, "\\.")}/foto/${CODE}/[0-9a-f-]{36}/og\\.jpg$`),
  );
});
