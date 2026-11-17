import { describe, expect, it } from "vitest";

describe("vitest setup", () => {
  it("loads a module marked server-only", async () => {
    const mod = await import("./fixtures/server-only-module");
    expect(mod.marker).toBe("loaded");
  });

  it("resolves the @/ path alias", async () => {
    const mod = await import("@/tests/fixtures/server-only-module");
    expect(mod.marker).toBe("loaded");
  });
});
