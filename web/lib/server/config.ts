import "server-only";

// Reads and validates the environment of kost-web. Nothing is cached:
// getConfig() reads the environment on every call, so one build follows
// whatever values the running service was given, and the emulator guard is
// re-checked each time the configuration is used.

export const REQUIRED_VARIABLES = [
  "PUBLIC_BASE_URL",
  "GOOGLE_CLOUD_PROJECT",
  "FIREBASE_WEB_API_KEY",
  "FIREBASE_AUTH_DOMAIN",
  "STORAGE_BUCKET",
  "KOST_ADDRESS",
] as const;

export const OPTIONAL_VARIABLES = [
  "PORT",
  "ML_BASE_URL",
  "ML_TIMEOUT_SECONDS",
  "WHATSAPP_NUMBER",
  "KOST_MAP_LAT",
  "KOST_MAP_LNG",
] as const;

// Local and test only. With the Auth emulator variable set, the Admin SDK
// accepts unsigned tokens, so these must never be present on Cloud Run.
export const EMULATOR_VARIABLES = [
  "FIRESTORE_EMULATOR_HOST",
  "FIREBASE_AUTH_EMULATOR_HOST",
  "FIREBASE_STORAGE_EMULATOR_HOST",
] as const;

// Default from design.md ("Dasar deploy"), not yet measured.
export const DEFAULT_ML_TIMEOUT_SECONDS = 15;

export type Config = {
  publicBaseUrl: string;
  googleCloudProject: string;
  firebaseWebApiKey: string;
  firebaseAuthDomain: string;
  storageBucket: string;
  kostAddress: string;
  mlBaseUrl: string | null;
  mlTimeoutSeconds: number;
  whatsappNumber: string | null;
  kostMapLat: number | null;
  kostMapLng: number | null;
  isCloudRun: boolean;
  usesEmulator: boolean;
};

// The message names variables only. It never contains a variable's value.
export class ConfigError extends Error {
  readonly variables: readonly string[];

  constructor(message: string, variables: readonly string[]) {
    super(message);
    this.name = "ConfigError";
    this.variables = variables;
  }
}

type Env = Record<string, string | undefined>;

function read(env: Env, name: string): string | null {
  const value = env[name]?.trim();
  return value ? value : null;
}

function parseHttpUrl(value: string): string | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  return value.replace(/\/+$/, "");
}

function parseNumber(value: string, min: number, max: number): number | null {
  if (!/^-?\d+(\.\d+)?$/.test(value)) return null;
  const parsed = Number(value);
  return parsed >= min && parsed <= max ? parsed : null;
}

export function getConfig(env: Env = process.env): Config {
  const isCloudRun = read(env, "K_SERVICE") !== null;
  const emulatorsSet = EMULATOR_VARIABLES.filter((name) => read(env, name) !== null);

  // Checked before anything else, so a misconfigured Cloud Run service never
  // gets a configuration object.
  if (isCloudRun && emulatorsSet.length > 0) {
    throw new ConfigError(
      `Variabel emulator tidak boleh terpasang di Cloud Run: ${emulatorsSet.join(", ")}. ` +
        "Hapus variabel itu dari layanan, lalu mulai ulang.",
      emulatorsSet,
    );
  }

  const missing: string[] = REQUIRED_VARIABLES.filter((name) => read(env, name) === null);
  const invalid: Array<{ name: string; rule: string }> = [];

  const publicBaseUrlRaw = read(env, "PUBLIC_BASE_URL");
  const publicBaseUrl = publicBaseUrlRaw === null ? null : parseHttpUrl(publicBaseUrlRaw);
  if (publicBaseUrlRaw !== null && publicBaseUrl === null) {
    invalid.push({ name: "PUBLIC_BASE_URL", rule: "harus URL http atau https" });
  }

  const mlBaseUrlRaw = read(env, "ML_BASE_URL");
  const mlBaseUrl = mlBaseUrlRaw === null ? null : parseHttpUrl(mlBaseUrlRaw);
  if (mlBaseUrlRaw !== null && mlBaseUrl === null) {
    invalid.push({ name: "ML_BASE_URL", rule: "harus URL http atau https" });
  }

  const mlTimeoutRaw = read(env, "ML_TIMEOUT_SECONDS");
  const mlTimeout = mlTimeoutRaw === null ? null : parseNumber(mlTimeoutRaw, 0, 3600);
  if (mlTimeoutRaw !== null && (mlTimeout === null || mlTimeout === 0)) {
    invalid.push({
      name: "ML_TIMEOUT_SECONDS",
      rule: "harus angka lebih dari 0 dan paling besar 3600",
    });
  }

  const latRaw = read(env, "KOST_MAP_LAT");
  const kostMapLat = latRaw === null ? null : parseNumber(latRaw, -90, 90);
  if (latRaw !== null && kostMapLat === null) {
    invalid.push({ name: "KOST_MAP_LAT", rule: "harus angka antara -90 dan 90" });
  }

  const lngRaw = read(env, "KOST_MAP_LNG");
  const kostMapLng = lngRaw === null ? null : parseNumber(lngRaw, -180, 180);
  if (lngRaw !== null && kostMapLng === null) {
    invalid.push({ name: "KOST_MAP_LNG", rule: "harus angka antara -180 dan 180" });
  }

  if (missing.length > 0 || invalid.length > 0) {
    const parts: string[] = [];
    if (missing.length > 0) {
      parts.push(`Variabel wajib belum diisi: ${missing.join(", ")}.`);
    }
    if (invalid.length > 0) {
      const described = invalid.map(({ name, rule }) => `${name} (${rule})`).join("; ");
      parts.push(`Nilai variabel tidak sah: ${described}.`);
    }
    parts.push("Lihat web/.env.example untuk daftar variabel.");
    throw new ConfigError(parts.join(" "), [
      ...missing,
      ...invalid.map(({ name }) => name),
    ]);
  }

  return {
    publicBaseUrl: publicBaseUrl as string,
    googleCloudProject: read(env, "GOOGLE_CLOUD_PROJECT") as string,
    firebaseWebApiKey: read(env, "FIREBASE_WEB_API_KEY") as string,
    firebaseAuthDomain: read(env, "FIREBASE_AUTH_DOMAIN") as string,
    storageBucket: read(env, "STORAGE_BUCKET") as string,
    kostAddress: read(env, "KOST_ADDRESS") as string,
    mlBaseUrl,
    mlTimeoutSeconds: mlTimeout ?? DEFAULT_ML_TIMEOUT_SECONDS,
    whatsappNumber: read(env, "WHATSAPP_NUMBER"),
    kostMapLat,
    kostMapLng,
    isCloudRun,
    usesEmulator: emulatorsSet.length > 0,
  };
}
