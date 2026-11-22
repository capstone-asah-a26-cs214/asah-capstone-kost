import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMULATOR_VARIABLES } from "@/lib/server/config";
import { checkConfigAtStartup } from "@/lib/server/startup-check";
import { register } from "@/instrumentation";
import { envExampleValues } from "./helpers/env-example";
import { webRoot } from "./helpers/repo-files";

const MARK = "VALUE-MARKER";
const requiredEnv = {
  PUBLIC_BASE_URL: "https://kost.example.test",
  GOOGLE_CLOUD_PROJECT: `demo-kost-${MARK}`,
  FIREBASE_WEB_API_KEY: `fake-web-key-${MARK}`,
  FIREBASE_AUTH_DOMAIN: "demo-kost.example.test",
  STORAGE_BUCKET: "demo-kost-photos",
  KOST_ADDRESS: `Jalan Contoh ${MARK}`,
};
const ALL_NAMES = [
  ...Object.keys(requiredEnv),
  "K_SERVICE",
  "FIRESTORE_EMULATOR_HOST",
  "FIREBASE_AUTH_EMULATOR_HOST",
  "FIREBASE_STORAGE_EMULATOR_HOST",
  "NEXT_RUNTIME",
];

let exit: ReturnType<typeof vi.spyOn>;
let logError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  for (const name of ALL_NAMES) vi.stubEnv(name, undefined);
  // process.exit must not end the test run; the spy records the call.
  exit = vi.spyOn(process, "exit").mockImplementation((() => undefined) as never);
  logError = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function stubEnv(values: Record<string, string>) {
  for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value);
}

describe("checkConfigAtStartup (2.2, 3.1)", () => {
  it("does nothing when the configuration is valid", () => {
    stubEnv(requiredEnv);
    checkConfigAtStartup();
    expect(exit).not.toHaveBeenCalled();
    expect(logError).not.toHaveBeenCalled();
  });

  it("exits with code 1 and names the missing variable", () => {
    stubEnv({ ...requiredEnv, KOST_ADDRESS: "" });
    checkConfigAtStartup();
    expect(exit).toHaveBeenCalledWith(1);
    const message = String(logError.mock.calls[0][0]);
    expect(message).toContain("KOST_ADDRESS");
    expect(message).not.toContain(MARK);
  });

  it("exits with code 1 when an emulator variable is set on Cloud Run", () => {
    stubEnv({
      ...requiredEnv,
      K_SERVICE: "kost-web",
      FIREBASE_AUTH_EMULATOR_HOST: `127.0.0.1:9099-${MARK}`,
    });
    checkConfigAtStartup();
    expect(exit).toHaveBeenCalledWith(1);
    const message = String(logError.mock.calls[0][0]);
    expect(message).toContain("FIREBASE_AUTH_EMULATOR_HOST");
    expect(message).not.toContain(MARK);
  });

  // Owner, 22 November 2026: the ready-made local values in web/.env.example
  // must never start kost-web on Cloud Run.
  it("exits with code 1 when the values of .env.example are set on Cloud Run", () => {
    const values = envExampleValues(path.join(webRoot, ".env.example"));
    stubEnv({ ...values, K_SERVICE: "kost-web" });
    checkConfigAtStartup();
    expect(exit).toHaveBeenCalledWith(1);
    const message = String(logError.mock.calls[0][0]);
    for (const name of EMULATOR_VARIABLES) expect(message).toContain(name);
    expect(message).not.toContain("127.0.0.1");
  });

  it("starts with the values of .env.example off Cloud Run", () => {
    stubEnv(envExampleValues(path.join(webRoot, ".env.example")));
    checkConfigAtStartup();
    expect(exit).not.toHaveBeenCalled();
    expect(logError).not.toHaveBeenCalled();
  });
});

describe("instrumentation register()", () => {
  it("runs the check on the Node.js runtime", async () => {
    stubEnv({ NEXT_RUNTIME: "nodejs" });
    await register();
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("skips the check on other runtimes", async () => {
    stubEnv({ NEXT_RUNTIME: "edge" });
    await register();
    expect(exit).not.toHaveBeenCalled();
  });
});
