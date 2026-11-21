import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/server/errors";
import { appErrorResponse, HTTP_STATUS_BY_CODE } from "@/lib/server/http";
import { readRepoFile } from "./emulator/helpers";

// appErrorResponse() turns an AppError into the error answer of
// docs/api-contract.md section 1.3 (task 38).

describe("appErrorResponse", () => {
  it("uses the status of every code in the contract table", () => {
    const contract = readRepoFile("docs/api-contract.md");
    const rows = [...contract.matchAll(/^\| (\d{3}) \| `([A-Z_]+)` \|/gm)].map((match) => [match[2], Number(match[1])]);
    expect(rows.length).toBeGreaterThan(10);
    expect(Object.fromEntries(rows)).toEqual(HTTP_STATUS_BY_CODE);
  });

  it("sends details only with VALIDATION_ERROR", async () => {
    const details = [{ field: "file", message: "Pilih foto." }];
    const validation = appErrorResponse(new AppError("VALIDATION_ERROR", "Perbaiki.", details));
    expect(validation.status).toBe(422);
    expect(await validation.json()).toEqual({ error: { code: "VALIDATION_ERROR", message: "Perbaiki.", details } });

    const other = appErrorResponse(new AppError("BAD_REQUEST", "Rusak.", details));
    expect(other.status).toBe(400);
    expect(await other.json()).toEqual({ error: { code: "BAD_REQUEST", message: "Rusak." } });
    expect(other.headers.get("Cache-Control")).toBe("no-store");
  });
});
