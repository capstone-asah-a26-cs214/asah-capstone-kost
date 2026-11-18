import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { roomCreateSchema } from "@/lib/schemas/room";
import { webRoot } from "./helpers/repo-files";

// Task 21: data/simulated/sample-room.json (6.20, 22.9).

const sampleFile = path.join(webRoot, "..", "data", "simulated", "sample-room.json");
const sample = JSON.parse(readFileSync(sampleFile, "utf8"));

describe("simulated sample room", () => {
  it("is labelled as simulated data inside the file", () => {
    expect(sample.label).toMatch(/^DATA SIMULASI\. Bukan data Kost Umik Susi\./);
  });

  it("is room CONTOH-01 at Rp750.000 with simulated data and status (22.9)", () => {
    expect(sample.room).toMatchObject({
      code: "CONTOH-01",
      monthlyPrice: 750000,
      dataSource: "simulated",
      statusSource: "simulated",
    });
  });

  it("passes the schema the repository uses", () => {
    const result = roomCreateSchema.safeParse({ ...sample.room, requestId: randomUUID() });
    expect(result.success, result.success ? "" : result.error.message).toBe(true);
  });

  it("does not use Rp600 ribu, the interview example (6.20)", () => {
    for (const file of [sampleFile, path.join(webRoot, "scripts", "seed-sample-room.ts")]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/600[.,]?000|600 ?ribu|600rb/i);
    }
  });
});
