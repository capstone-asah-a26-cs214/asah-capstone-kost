import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { webRoot } from "./helpers/repo-files";

// Task 59 (requirement 21.7): docs/testing/project-foundation-bukti.md maps
// every criterion of the spec to its evidence. This test checks the form of
// that file and that every reference in it exists. It does not judge whether
// a status "lulus" is true; that comes from the runs themselves. Only the
// evidence file of project-foundation is checked (owner, 22 November 2026).

const repoRoot = path.resolve(webRoot, "..");
const read = (file: string) => readFileSync(path.join(repoRoot, file), "utf8");

const REQUIREMENTS = ".kiro/specs/project-foundation/requirements.md";
const TASKS = ".kiro/specs/project-foundation/tasks.md";
const EVIDENCE = "docs/testing/project-foundation-bukti.md";

const STATUS = /^(lulus|belum diuji|lulus sebagian \(.+\)|dikerjakan spec lain \(.+\))$/;

type Reference =
  | { kind: "test"; file: string; title: string }
  | { kind: "pytest"; file: string; name: string }
  | { kind: "section"; file: string; heading: string };

type Row = { id: string; status: string; evidence: string; references: Reference[] };

function parseReferences(cell: string): Reference[] {
  const references: Reference[] = [];
  for (const match of cell.matchAll(/`([^`]+)` › "([^"]+)"/g)) {
    references.push({ kind: "test", file: match[1], title: match[2] });
  }
  for (const match of cell.matchAll(/`([^`]+\.py)` › `(test_\w+)`/g)) {
    references.push({ kind: "pytest", file: match[1], name: match[2] });
  }
  for (const match of cell.matchAll(/`([^`]+\.md)` › bagian "([^"]+)"/g)) {
    references.push({ kind: "section", file: match[1], heading: match[2] });
  }
  return references;
}

function parseRows(text: string): Row[] {
  return [...text.matchAll(/^\| (\d+\.\d+) \| (.+?) \| (.*) \|$/gm)].map((match) => ({
    id: match[1],
    status: match[2],
    evidence: match[3],
    references: parseReferences(match[3]),
  }));
}

function criteria(): { ids: string[]; screen: Set<string>; real: Set<string> } {
  const ids: string[] = [];
  const screen = new Set<string>();
  const real = new Set<string>();
  // The marker of a criterion comes right after its number; the same words
  // later in the text (21.7 names [nyata]) are not a marker.
  // A whole requirement can be marked instead ("Semua kriteria di bagian ini
  // **[nyata]**", requirement 22).
  for (const section of read(REQUIREMENTS).split(/^(?=## )/m)) {
    const wholeSectionReal = section.includes("Semua kriteria di bagian ini **[nyata]**");
    for (const match of section.matchAll(/^- \*\*(\d+\.\d+)\*\*(.*)$/gm)) {
      ids.push(match[1]);
      if (match[2].startsWith(" **[layar")) screen.add(match[1]);
      if (match[2].startsWith(" **[nyata]**") || wholeSectionReal) real.add(match[1]);
    }
  }
  return { ids, screen, real };
}

// The table in tasks.md of the [nyata] criteria task 23 did not prove.
function pendingReal(): string[] {
  const text = read(TASKS);
  const start = text.indexOf("Kriteria **[nyata]** yang tidak dibuktikan task 23");
  expect(start).toBeGreaterThan(-1);
  const rest = text.slice(start);
  const end = rest.indexOf("\n## ");
  const section = end === -1 ? rest : rest.slice(0, end);
  return [...section.matchAll(/^\| ([\d., ]+) \|/gm)].flatMap((match) =>
    match[1].split(",").map((id) => id.trim()),
  );
}

function headings(file: string): Set<string> {
  return new Set([...read(file).matchAll(/^#{1,6} (.+?)\s*$/gm)].map((match) => match[1]));
}

function referenceExists(reference: Reference): boolean {
  if (!existsSync(path.join(repoRoot, reference.file))) return false;
  if (reference.kind === "section") return headings(reference.file).has(reference.heading);
  const source = read(reference.file);
  if (reference.kind === "pytest") return source.includes(`def ${reference.name}(`);
  return ['"', "'", "`"].some((quote) => source.includes(`${quote}${reference.title}${quote}`));
}

describe("the evidence file of project-foundation (21.7)", () => {
  const rows = parseRows(read(EVIDENCE));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const { ids, screen, real } = criteria();

  it("recognises the reference forms", () => {
    const cell =
      '`web/tests/a.test.ts` › "does a thing"; `ml/tests/test_b.py` › `test_b_works`; ' +
      '`docs/testing/c.md` › bagian "Task 1 — `x` (1 Januari 2026)"; teks lain';
    expect(parseReferences(cell)).toEqual([
      { kind: "test", file: "web/tests/a.test.ts", title: "does a thing" },
      { kind: "pytest", file: "ml/tests/test_b.py", name: "test_b_works" },
      { kind: "section", file: "docs/testing/c.md", heading: "Task 1 — `x` (1 Januari 2026)" },
    ]);
    expect(parseRows("| 1.1 | lulus | teks |\n| 1.2 | belum diuji | teks |")).toHaveLength(2);
  });

  it("reads the criteria of requirements.md and the rows of the evidence file", () => {
    expect(ids.length).toBeGreaterThan(200);
    expect(ids).toEqual(expect.arrayContaining(["1.1", "8.14", "21.7", "22.11"]));
    expect(screen.has("6.24") && real.has("8.14") && real.has("22.11")).toBe(true);
    expect(real.has("21.7") || screen.has("21.7")).toBe(false);
    expect(rows.length).toBeGreaterThan(200);
  });

  it("maps every criterion exactly once", () => {
    const listed = rows.map((row) => row.id);
    expect(listed.filter((id, index) => listed.indexOf(id) !== index)).toEqual([]);
    expect([...listed].sort()).toEqual([...ids].sort());
  });

  it("uses only the four statuses", () => {
    expect(rows.filter((row) => !STATUS.test(row.status)).map((row) => row.id)).toEqual([]);
  });

  it("marks the pending [nyata] criteria of tasks.md as belum diuji", () => {
    const pending = pendingReal();
    expect(pending).toEqual(expect.arrayContaining(["4.7", "8.15", "20.8", "14.15", "14.17"]));
    expect(pending.filter((id) => byId.get(id)?.status !== "belum diuji")).toEqual([]);
  });

  it("marks the [layar] criteria as dikerjakan spec lain", () => {
    expect(
      [...screen].filter((id) => !byId.get(id)?.status.startsWith("dikerjakan spec lain (")),
    ).toEqual([]);
  });

  it("gives every passing criterion at least one reference", () => {
    const passing = rows.filter((row) => row.status === "lulus" || row.status.startsWith("lulus sebagian ("));
    expect(passing.filter((row) => row.references.length === 0).map((row) => row.id)).toEqual([]);
  });

  it("proves a [nyata] criterion only with a note in docs/testing", () => {
    const proven = rows.filter((row) => real.has(row.id) && row.status.startsWith("lulus"));
    expect(
      proven
        .filter((row) => !row.references.some((ref) => ref.kind === "section" && ref.file.startsWith("docs/testing/")))
        .map((row) => row.id),
    ).toEqual([]);
  });

  it("points every reference at a file, test, or section that exists", () => {
    const missing = rows.flatMap((row) =>
      row.references.filter((reference) => !referenceExists(reference)).map((reference) => ({ id: row.id, ...reference })),
    );
    expect(missing).toEqual([]);
  });
});
