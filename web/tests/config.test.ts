import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { describe, expect, it } from "vitest";
import {
  ConfigError,
  DEFAULT_ML_TIMEOUT_SECONDS,
  EMULATOR_VARIABLES,
  OPTIONAL_VARIABLES,
  REQUIRED_VARIABLES,
  getConfig,
} from "@/lib/server/config";
import { envExampleValues, readEnvExample } from "./helpers/env-example";
import { listFiles, webRoot } from "./helpers/repo-files";
import { scanText } from "./helpers/secret-scan";

// Fake values only. Each one carries a marker so a test can prove that no
// value ever appears in an error message.
const MARK = "VALUE-MARKER";
const requiredEnv = {
  PUBLIC_BASE_URL: `https://kost.example.test/${MARK}`,
  GOOGLE_CLOUD_PROJECT: `demo-kost-${MARK}`,
  FIREBASE_WEB_API_KEY: `fake-web-key-${MARK}`,
  FIREBASE_AUTH_DOMAIN: `demo-kost-${MARK}.example.test`,
  STORAGE_BUCKET: `demo-kost-${MARK}-photos`,
  KOST_ADDRESS: `Jalan Contoh ${MARK}`,
};
const emulatorEnv = {
  FIRESTORE_EMULATOR_HOST: `127.0.0.1:8080-${MARK}`,
  FIREBASE_AUTH_EMULATOR_HOST: `127.0.0.1:9099-${MARK}`,
  FIREBASE_STORAGE_EMULATOR_HOST: `127.0.0.1:9199-${MARK}`,
};

function captureError(env: Record<string, string | undefined>): ConfigError {
  try {
    getConfig(env);
  } catch (error) {
    expect(error).toBeInstanceOf(ConfigError);
    return error as ConfigError;
  }
  throw new Error("getConfig did not throw");
}

describe("required variables (2.2)", () => {
  it.each(REQUIRED_VARIABLES)("rejects the configuration when %s is missing", (name) => {
    const env: Record<string, string | undefined> = { ...requiredEnv };
    delete env[name];
    const error = captureError(env);
    expect(error.message).toContain(name);
    expect(error.variables).toEqual([name]);
  });

  it.each(REQUIRED_VARIABLES)("treats a blank %s as missing", (name) => {
    const error = captureError({ ...requiredEnv, [name]: "   " });
    expect(error.variables).toEqual([name]);
  });

  it("names every missing variable in one message", () => {
    const error = captureError({});
    for (const name of REQUIRED_VARIABLES) expect(error.message).toContain(name);
    expect(error.variables).toEqual([...REQUIRED_VARIABLES]);
  });

  it("accepts all required variables with every optional one empty (2.4)", () => {
    const config = getConfig({ ...requiredEnv });
    expect(config.publicBaseUrl).toBe(requiredEnv.PUBLIC_BASE_URL);
    expect(config.mlBaseUrl).toBeNull();
    expect(config.mlTimeoutSeconds).toBe(DEFAULT_ML_TIMEOUT_SECONDS);
    expect(config.whatsappNumber).toBeNull();
    expect(config.kostMapLat).toBeNull();
    expect(config.kostMapLng).toBeNull();
    expect(config.kostMapsUrl).toBeNull();
    expect(config.kostMapsEmbedUrl).toBeNull();
    expect(config.isCloudRun).toBe(false);
    expect(config.usesEmulator).toBe(false);
  });

  it.each([
    ["en-dash mojibake", `Jalan Contoh \u00E2\u20AC\u201C Surabaya ${MARK}`],
    ["Latin-1 Ã mojibake", `Jalan Contoh \u00C3\u00A9 Surabaya ${MARK}`],
    ["Latin-1 Â mojibake", `Jalan Contoh \u00C2\u00B7 Surabaya ${MARK}`],
  ])("rejects KOST_ADDRESS with %s without showing its value (RP14)", (_label, value) => {
    const error = captureError({ ...requiredEnv, KOST_ADDRESS: value });
    expect(error.variables).toEqual(["KOST_ADDRESS"]);
    expect(error.message).toContain("KOST_ADDRESS");
    expect(error.message).toContain("UTF-8");
    expect(error.message).not.toContain(MARK);
    expect(String(error)).not.toContain(MARK);
  });

  it("accepts valid UTF-8 KOST_ADDRESS with en-dash or ASCII hyphen (RP14)", () => {
    const withEnDash = getConfig({ ...requiredEnv, KOST_ADDRESS: "Jalan Contoh \u2013 Surabaya" });
    expect(withEnDash.kostAddress).toBe("Jalan Contoh \u2013 Surabaya");
    const withHyphen = getConfig({ ...requiredEnv, KOST_ADDRESS: "Jalan Contoh - Surabaya" });
    expect(withHyphen.kostAddress).toBe("Jalan Contoh - Surabaya");
  });
});

describe("optional variables", () => {
  it("reads optional values when they are set", () => {
    const config = getConfig({
      ...requiredEnv,
      ML_BASE_URL: "http://127.0.0.1:8000/",
      ML_TIMEOUT_SECONDS: "20",
      WHATSAPP_NUMBER: "620000000000",
      KOST_MAP_LAT: "-7.3",
      KOST_MAP_LNG: "112.7",
      KOST_MAPS_URL: "https://maps.app.goo.gl/contohKodeTempatUji",
      KOST_MAPS_EMBED_URL: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d0",
    });
    expect(config.mlBaseUrl).toBe("http://127.0.0.1:8000");
    expect(config.mlTimeoutSeconds).toBe(20);
    expect(config.whatsappNumber).toBe("620000000000");
    expect(config.kostMapLat).toBe(-7.3);
    expect(config.kostMapLng).toBe(112.7);
    expect(config.kostMapsUrl).toBe("https://maps.app.goo.gl/contohKodeTempatUji");
    expect(config.kostMapsEmbedUrl).toBe("https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d0");
  });

  it.each([
    "https://maps.app.goo.gl/contohKodeTempatUji",
    "https://maps.google.com/?q=-0.25,0.75",
    "https://maps.google.com/maps?q=-0.25,0.75",
    "https://www.google.com/maps",
    "https://www.google.com/maps/place/Tempat+Uji/@-0.25,0.75,17z",
  ])("accepts valid KOST_MAPS_URL=%s", (value) => {
    const config = getConfig({ ...requiredEnv, KOST_MAPS_URL: value });
    expect(config.kostMapsUrl).toBe(value);
  });

  it.each([
    "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d0",
    "https://www.google.com/maps/embed/contoh?pb=1",
  ])("accepts valid KOST_MAPS_EMBED_URL=%s", (value) => {
    const config = getConfig({ ...requiredEnv, KOST_MAPS_EMBED_URL: value });
    expect(config.kostMapsEmbedUrl).toBe(value);
  });

  it.each([
    ["PUBLIC_BASE_URL", "kost.example.test"],
    ["PUBLIC_BASE_URL", "ftp://kost.example.test"],
    ["ML_BASE_URL", "not a url"],
    ["ML_TIMEOUT_SECONDS", "abc"],
    ["ML_TIMEOUT_SECONDS", "0"],
    ["ML_TIMEOUT_SECONDS", "-5"],
    ["KOST_MAP_LAT", "91"],
    ["KOST_MAP_LAT", "1e2"],
    ["KOST_MAP_LNG", "-181"],
    ["KOST_MAPS_URL", "http://maps.app.goo.gl/contoh"],
    ["KOST_MAPS_URL", "https://maps.app.goo.gl/"],
    ["KOST_MAPS_URL", "https://www.google.com/"],
    ["KOST_MAPS_URL", "https://www.google.com/search?q=kost"],
    ["KOST_MAPS_URL", "https://www.google.com/maps-lain"],
    ["KOST_MAPS_URL", "https://maps.example.test/maps"],
    ["KOST_MAPS_URL", "https://maps.google.com/?key=buatan"],
    ["KOST_MAPS_URL", "https://maps.google.com:8443/?q=0,0"],
    ["KOST_MAPS_URL", "https://user:pass@maps.google.com/?q=0,0"],
    ["KOST_MAPS_URL", "javascript:alert(1)"],
    ["KOST_MAPS_EMBED_URL", "http://www.google.com/maps/embed?pb=1"],
    ["KOST_MAPS_EMBED_URL", "https://maps.google.com/maps/embed?pb=1"],
    ["KOST_MAPS_EMBED_URL", "https://www.google.com/maps"],
    ["KOST_MAPS_EMBED_URL", "https://www.google.com/maps/embed-palsu?pb=1"],
    ["KOST_MAPS_EMBED_URL", "https://www.google.com/maps/embed?pb=1&key=buatan"],
    ["KOST_MAPS_EMBED_URL", "https://www.google.com/maps/embed?pb=1&KEY=buatan"],
    ["KOST_MAPS_EMBED_URL", "https://www.google.com/maps/embed/v1/place?q=kost"],
    ["KOST_MAPS_EMBED_URL", "https://www.google.com:8443/maps/embed?pb=1"],
    ["KOST_MAPS_EMBED_URL", "https://evil.example.test/maps/embed?pb=1"],
    // catalog-reach R8.4 (CR8).
    ["GOOGLE_SITE_VERIFICATION", "pendek"],
    ["GOOGLE_SITE_VERIFICATION", "token dengan spasi"],
    ["GOOGLE_SITE_VERIFICATION", '"><script>alert(1)</script>'],
    ["GOOGLE_SITE_VERIFICATION", "a".repeat(101)],
  ])("rejects %s=%s and names the variable", (name, value) => {
    const error = captureError({ ...requiredEnv, [name]: value });
    expect(error.variables).toEqual([name]);
    expect(error.message).toContain(name);
  });

  it("reads GOOGLE_SITE_VERIFICATION as a public token, or null when empty (catalog-reach R8.1, R8.3)", () => {
    expect(getConfig({ ...requiredEnv }).googleSiteVerification).toBeNull();
    expect(getConfig({ ...requiredEnv, GOOGLE_SITE_VERIFICATION: "  " }).googleSiteVerification).toBeNull();
    expect(
      getConfig({ ...requiredEnv, GOOGLE_SITE_VERIFICATION: "Abc_DEF-123456789xyz" }).googleSiteVerification,
    ).toBe("Abc_DEF-123456789xyz");
  });
});

describe("emulator guard (3.2, 3.3, 3.4, 3.5)", () => {
  it.each(EMULATOR_VARIABLES)(
    "throws when K_SERVICE is set together with %s",
    (name) => {
      const error = captureError({
        ...requiredEnv,
        K_SERVICE: "kost-web",
        [name]: emulatorEnv[name],
      });
      expect(error.variables).toEqual([name]);
      expect(error.message).toContain(name);
      expect(error.message).toContain("Cloud Run");
    },
  );

  it("names all emulator variables that are set on Cloud Run", () => {
    const error = captureError({ ...requiredEnv, ...emulatorEnv, K_SERVICE: "kost-web" });
    expect(error.variables).toEqual([...EMULATOR_VARIABLES]);
  });

  it("checks the guard before required variables", () => {
    const error = captureError({ K_SERVICE: "kost-web", ...emulatorEnv });
    expect(error.variables).toEqual([...EMULATOR_VARIABLES]);
  });

  it("re-checks on every call instead of caching the first result", () => {
    const env: Record<string, string | undefined> = { ...requiredEnv, K_SERVICE: "kost-web" };
    expect(getConfig(env).isCloudRun).toBe(true);
    env.FIREBASE_AUTH_EMULATOR_HOST = emulatorEnv.FIREBASE_AUTH_EMULATOR_HOST;
    expect(() => getConfig(env)).toThrow(ConfigError);
  });

  it("uses the emulators when K_SERVICE is not set", () => {
    const config = getConfig({ ...requiredEnv, ...emulatorEnv });
    expect(config.usesEmulator).toBe(true);
    expect(config.isCloudRun).toBe(false);
  });

  it("starts normally on Cloud Run without emulator variables", () => {
    const config = getConfig({ ...requiredEnv, K_SERVICE: "kost-web" });
    expect(config.isCloudRun).toBe(true);
    expect(config.usesEmulator).toBe(false);
  });

  it("ignores emulator variables that are set but blank", () => {
    const config = getConfig({
      ...requiredEnv,
      K_SERVICE: "kost-web",
      FIRESTORE_EMULATOR_HOST: "",
    });
    expect(config.usesEmulator).toBe(false);
  });
});

describe("messages never show values (2.2, 3.6)", () => {
  it.each([
    ["a missing variable", { ...requiredEnv, KOST_ADDRESS: undefined }],
    ["an emulator variable on Cloud Run", { ...requiredEnv, ...emulatorEnv, K_SERVICE: `kost-web-${MARK}` }],
    ["an invalid value", { ...requiredEnv, ML_TIMEOUT_SECONDS: `x-${MARK}` }],
    ["an invalid KOST_MAPS_URL", { ...requiredEnv, KOST_MAPS_URL: `https://evil.example.test/${MARK}` }],
    ["an invalid KOST_MAPS_EMBED_URL", { ...requiredEnv, KOST_MAPS_EMBED_URL: `https://www.google.com/maps/embed?pb=${MARK}&key=1` }],
  ])("for %s", (_label, env) => {
    const error = captureError(env);
    expect(error.message).not.toContain(MARK);
    expect(String(error)).not.toContain(MARK);
  });
});

// The only values web/.env.example may hold (2.1; owner, 22 November 2026):
// local values for the emulators and made-up values. Any other value, a real
// looking number or address included, fails here.
const LOCAL_VALUES: Record<string, string> = {
  PUBLIC_BASE_URL: "http://localhost:3000",
  GOOGLE_CLOUD_PROJECT: "demo-kost-umik-susi",
  FIREBASE_WEB_API_KEY: "demo-web-api-key-buatan",
  FIREBASE_AUTH_DOMAIN: "demo-kost-umik-susi.firebaseapp.com",
  STORAGE_BUCKET: "demo-kost-umik-susi-photos",
  KOST_ADDRESS: "Alamat buatan, hanya untuk emulator",
  PORT: "",
  ML_BASE_URL: "http://127.0.0.1:8000",
  ML_TIMEOUT_SECONDS: "",
  WHATSAPP_NUMBER: "620000000000",
  KOST_MAP_LAT: "0",
  KOST_MAP_LNG: "0",
  KOST_MAPS_URL: "",
  KOST_MAPS_EMBED_URL: "",
  GOOGLE_SITE_VERIFICATION: "",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  FIREBASE_STORAGE_EMULATOR_HOST: "127.0.0.1:9199",
};
const MADE_UP_NAMES = [
  "FIREBASE_WEB_API_KEY",
  "FIREBASE_AUTH_DOMAIN",
  "KOST_ADDRESS",
  "WHATSAPP_NUMBER",
  "KOST_MAP_LAT",
  "KOST_MAP_LNG",
];

describe(".env.example (2.1)", () => {
  const file = path.join(webRoot, ".env.example");
  const entries = readEnvExample(file);

  it("lists every required, optional, and emulator variable once", () => {
    const names = entries.map(({ name }) => name);
    expect(names.sort()).toEqual([...REQUIRED_VARIABLES, ...OPTIONAL_VARIABLES, ...EMULATOR_VARIABLES].sort());
  });

  it("holds only local emulator or made-up values", () => {
    expect(envExampleValues(file)).toEqual(LOCAL_VALUES);
  });

  it("labels every made-up value", () => {
    for (const name of MADE_UP_NAMES) {
      const entry = entries.find((candidate) => candidate.name === name);
      expect(entry?.comments.join(" ").toLowerCase(), name).toContain("buatan, hanya untuk emulator");
    }
  });

  it("points the emulator variables at the ports in firebase.json", () => {
    const firebase = JSON.parse(readFileSync(path.join(webRoot, "..", "firebase.json"), "utf8"));
    expect(envExampleValues(file)).toMatchObject({
      FIRESTORE_EMULATOR_HOST: `127.0.0.1:${firebase.emulators.firestore.port}`,
      FIREBASE_AUTH_EMULATOR_HOST: `127.0.0.1:${firebase.emulators.auth.port}`,
      FIREBASE_STORAGE_EMULATOR_HOST: `127.0.0.1:${firebase.emulators.storage.port}`,
    });
  });

  it("holds nothing the secret scan reports", () => {
    expect(scanText("web/.env.example", readFileSync(file, "utf8"))).toEqual([]);
  });

  it("gives a valid configuration that uses the emulators (3.4)", () => {
    const config = getConfig(envExampleValues(file));
    expect(config.usesEmulator).toBe(true);
    expect(config.isCloudRun).toBe(false);
    expect(config.googleCloudProject.startsWith("demo-")).toBe(true);
  });

  it("is refused on Cloud Run, naming the emulator variables without their values (3.1)", () => {
    const error = captureError({ ...envExampleValues(file), K_SERVICE: "kost-web" });
    expect(error.variables).toEqual([...EMULATOR_VARIABLES]);
    expect(error.message).not.toContain("127.0.0.1");
    expect(error.message).not.toContain("demo-web-api-key-buatan");
  });

  // [turunan] T67: the admin scripts load a copy of this file with Node's
  // --env-file-if-exists, whose parser must read it as docs/menjalankan-lokal.md and
  // Next.js do.
  it("reads the same through Node's env file parser", () => {
    expect(parseEnv(readFileSync(file, "utf8"))).toEqual(envExampleValues(file));
  });
});

describe(".gitignore (2.10)", () => {
  const repoRoot = path.resolve(webRoot, "..");
  // `git check-ignore` also reports paths that match a negated pattern
  // ("!.env.example"), so the matching pattern is inspected instead of the
  // exit code. Output: "<source>:<line>:<pattern>	<path>", empty fields when
  // nothing matches.
  const isIgnored = (file: string) => {
    const output = execFileSync(
      "git",
      ["check-ignore", "--no-index", "--verbose", "--non-matching", file],
      { cwd: repoRoot, encoding: "utf8" },
    );
    const pattern = output.split("	")[0].split(":").slice(2).join(":");
    return pattern !== "" && !pattern.startsWith("!");
  };

  it("ignores .env files", () => {
    expect(isIgnored("web/.env")).toBe(true);
    expect(isIgnored("web/.env.local")).toBe(true);
    expect(isIgnored(".env")).toBe(true);
  });

  it("tracks .env.example", () => {
    expect(isIgnored("web/.env.example")).toBe(false);
  });
});

describe("no NEXT_PUBLIC_ variables in web code (2.6)", () => {
  it("finds none in application code", () => {
    const files = [
      ...listFiles("app"),
      ...listFiles("components"),
      ...listFiles("lib"),
      ...listFiles("scripts"),
      "instrumentation.ts",
      "proxy.ts",
      "next.config.ts",
    ].filter((file) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(file));
    const offenders = files.filter((file) => {
      try {
        return readFileSync(path.join(webRoot, file), "utf8").includes("NEXT_PUBLIC_");
      } catch {
        return false; // instrumentation.ts and proxy.ts may not exist yet
      }
    });
    expect(offenders).toEqual([]);
  });
});
