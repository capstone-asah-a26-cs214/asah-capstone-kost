import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GET } from "@/app/health/route";
import packageJson from "@/package.json";
import { listFiles, webRoot } from "./helpers/repo-files";

describe("GET /health (4.1)", () => {
  it("answers 200 with a flat body", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/json; charset=utf-8");

    const body = await response.json();
    expect(Object.keys(body).sort()).toEqual(["service", "status", "time", "version"]);
    expect(body).not.toHaveProperty("data");
    expect(body.status).toBe("ok");
    expect(body.service).toBe("kost-web");
    expect(body.version).toBe(packageJson.version);
  });

  it("reports the time as ISO 8601 in UTC", async () => {
    const before = Date.now();
    const body = await GET().json();
    const after = Date.now();
    expect(body.time).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    const time = Date.parse(body.time);
    expect(time).toBeGreaterThanOrEqual(before);
    expect(time).toBeLessThanOrEqual(after);
  });

  it("is not cached and sets no cookie", () => {
    const response = GET();
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("GET /health depends on nothing else (4.2, 4.3)", () => {
  const source = readFileSync(path.join(webRoot, "app/health/route.ts"), "utf8");
  const imports = [...source.matchAll(/from\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)].map(
    (match) => match[1] ?? match[2],
  );

  it("imports only package.json", () => {
    expect(imports).toEqual(["@/package.json"]);
  });

  it("takes no request argument, so it cannot read cookies or headers", () => {
    expect(GET.length).toBe(0);
  });
});

describe("there is no /healthz (4.6)", () => {
  it("has no healthz route folder", () => {
    expect(existsSync(path.join(webRoot, "app", "healthz"))).toBe(false);
    expect(listFiles("app").filter((file) => file.includes("healthz"))).toEqual([]);
  });
});
