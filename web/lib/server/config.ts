import "server-only";

import { z } from "zod";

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
  "KOST_MAPS_URL",
  "KOST_MAPS_EMBED_URL",
  // catalog-reach R8: the public Search Console token, not a secret.
  "GOOGLE_SITE_VERIFICATION",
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
  kostMapsUrl: string | null;
  kostMapsEmbedUrl: string | null;
  googleSiteVerification: string | null;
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

const KOST_MAPS_URL_RULE =
  "harus URL https ke maps.app.goo.gl, maps.google.com, atau www.google.com/maps tanpa kunci API";
const KOST_MAPS_EMBED_URL_RULE =
  "harus URL https ke www.google.com dengan path /maps/embed tanpa kunci API";
// [turunan RP14] Rejects common UTF-8-as-Windows-1252/Latin-1 mojibake
// sequences in KOST_ADDRESS without ever echoing the address value.
const KOST_ADDRESS_MOJIBAKE_PATTERN = /â€|Ã|Â/;
const KOST_ADDRESS_MOJIBAKE_RULE =
  "mengandung urutan karakter rusak (mojibake); simpan berkas konfigurasi sebagai UTF-8 tanpa BOM";

export const GOOGLE_SITE_VERIFICATION_PATTERN = /^[A-Za-z0-9_-]{10,100}$/;
const GOOGLE_SITE_VERIFICATION_RULE =
  "harus token verifikasi Search Console: 10 sampai 100 huruf, angka, garis bawah, atau tanda hubung";

function parseHttpsNoKeyUrl(value: string): URL | null {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.port !== "" || url.username !== "" || url.password !== "") return null;
  for (const param of url.searchParams.keys()) {
    if (param.toLowerCase() === "key") return null;
  }
  return url;
}

const kostMapsUrlSchema = z.string().refine((value) => {
  const url = parseHttpsNoKeyUrl(value);
  if (!url) return false;
  if (url.hostname === "maps.app.goo.gl") return url.pathname.length > 1;
  if (url.hostname === "maps.google.com") return true;
  if (url.hostname === "www.google.com") {
    return url.pathname === "/maps" || url.pathname.startsWith("/maps/");
  }
  return false;
}, KOST_MAPS_URL_RULE);

const kostMapsEmbedUrlSchema = z.string().refine((value) => {
  const url = parseHttpsNoKeyUrl(value);
  if (!url) return false;
  if (url.hostname !== "www.google.com") return false;
  if (url.pathname.startsWith("/maps/embed/v1")) return false;
  return url.pathname === "/maps/embed" || url.pathname.startsWith("/maps/embed/");
}, KOST_MAPS_EMBED_URL_RULE);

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

  const kostAddressRaw = read(env, "KOST_ADDRESS");
  if (kostAddressRaw !== null && KOST_ADDRESS_MOJIBAKE_PATTERN.test(kostAddressRaw)) {
    invalid.push({ name: "KOST_ADDRESS", rule: KOST_ADDRESS_MOJIBAKE_RULE });
  }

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

  const mapsUrlRaw = read(env, "KOST_MAPS_URL");
  const mapsUrlResult = mapsUrlRaw === null ? null : kostMapsUrlSchema.safeParse(mapsUrlRaw);
  const kostMapsUrl = mapsUrlResult?.success ? mapsUrlResult.data : null;
  if (mapsUrlRaw !== null && !mapsUrlResult?.success) {
    invalid.push({ name: "KOST_MAPS_URL", rule: KOST_MAPS_URL_RULE });
  }

  const mapsEmbedUrlRaw = read(env, "KOST_MAPS_EMBED_URL");
  const mapsEmbedUrlResult =
    mapsEmbedUrlRaw === null ? null : kostMapsEmbedUrlSchema.safeParse(mapsEmbedUrlRaw);
  const kostMapsEmbedUrl = mapsEmbedUrlResult?.success ? mapsEmbedUrlResult.data : null;
  if (mapsEmbedUrlRaw !== null && !mapsEmbedUrlResult?.success) {
    invalid.push({ name: "KOST_MAPS_EMBED_URL", rule: KOST_MAPS_EMBED_URL_RULE });
  }

  // [turunan CR8] The token Search Console gives for the meta tag method.
  const siteVerificationRaw = read(env, "GOOGLE_SITE_VERIFICATION");
  if (siteVerificationRaw !== null && !GOOGLE_SITE_VERIFICATION_PATTERN.test(siteVerificationRaw)) {
    invalid.push({ name: "GOOGLE_SITE_VERIFICATION", rule: GOOGLE_SITE_VERIFICATION_RULE });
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
    kostMapsUrl,
    kostMapsEmbedUrl,
    googleSiteVerification: siteVerificationRaw,
    isCloudRun,
    usesEmulator: emulatorsSet.length > 0,
  };
}
