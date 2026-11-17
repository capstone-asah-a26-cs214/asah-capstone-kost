import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkConfigAtStartup } from "@/lib/server/startup-check";
import { register } from "@/instrumentation";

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
