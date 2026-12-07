import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { webRoot } from "./helpers/repo-files";

// README for capstone reviewers (owner decision, 7 December 2026): README.md
// was shortened and its details moved to docs/menjalankan-lokal.md and
// docs/model/. Every relative link and image in those files must point to a
// file or folder that exists, so a reviewer never lands on a missing page.

const repoRoot = path.resolve(webRoot, "..");

const LINK = /!?\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const FENCE = /^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm;

// The relative link targets of a markdown text that do not exist, resolved
// against the folder of the file. External links and in-page anchors are left
// out; "#..." and "?..." are cut from the target before the check.
function missingRelativeLinks(text: string, fileDir: string): string[] {
  const withoutCode = text.replace(FENCE, "");
  const missing: string[] = [];
  for (const match of withoutCode.matchAll(LINK)) {
    const target = match[1];
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) continue;
    const filePart = decodeURI(target.split("#")[0].split("?")[0]);
    if (filePart === "") continue;
    if (!existsSync(path.resolve(fileDir, filePart))) missing.push(target);
  }
  return missing;
}

function checkedFiles(): string[] {
  const modelDir = path.join(repoRoot, "docs", "model");
  return [
    path.join(repoRoot, "README.md"),
    path.join(repoRoot, "docs", "menjalankan-lokal.md"),
    path.join(repoRoot, "docs", "checklist-asah.md"),
    path.join(repoRoot, "docs", "analysis", "laporan-analisis-data.md"),
    ...readdirSync(modelDir)
      .filter((name) => name.endsWith(".md"))
      .map((name) => path.join(modelDir, name)),
  ];
}

describe("relative links in README.md and the moved docs", () => {
  it("checks README.md, the local guide, the checklist, the spec 7 report, and every docs/model file", () => {
    const names = checkedFiles().map((file) => path.relative(repoRoot, file).replaceAll("\\", "/"));
    expect(names).toEqual(
      expect.arrayContaining([
        "README.md",
        "docs/menjalankan-lokal.md",
        "docs/checklist-asah.md",
        "docs/analysis/laporan-analisis-data.md",
        "docs/model/klasifikasi-pertanyaan.md",
        "docs/model/chatbot.md",
        "docs/model/prediksi-harga.md",
      ]),
    );
  });

  it.each(checkedFiles().map((file) => [path.relative(repoRoot, file).replaceAll("\\", "/"), file]))(
    "%s links only to files that exist",
    (_name, file) => {
      const text = readFileSync(file, "utf8");
      expect(missingRelativeLinks(text, path.dirname(file))).toEqual([]);
    },
  );

  it("reports a link to a missing file and skips external links, anchors, and code blocks", () => {
    const text = [
      "[ada](README.md) dan ![gambar](docs/tampilan.md)",
      "[hilang](docs/tidak-ada-berkas-ini.md#bagian)",
      "[luar](https://example.test/a) [surel](mailto:a@example.test) [jangkar](#ringkasan)",
      "```",
      "[di blok kode](docs/juga-tidak-ada.md)",
      "```",
    ].join("\n");
    expect(missingRelativeLinks(text, repoRoot)).toEqual(["docs/tidak-ada-berkas-ini.md#bagian"]);
  });
});
