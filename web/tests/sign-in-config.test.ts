import { describe, expect, it } from "vitest";
import { ConfigError } from "@/lib/server/config";
import { getSignInClientConfig } from "@/lib/server/sign-in-config";

// admin-auth task 3 (R1.3, design A1): the sign-in page gets the two public
// Firebase values from the environment at request time, and the address of
// the Authentication emulator only while the emulator variable is set.

const env = {
  PUBLIC_BASE_URL: "https://kost.example.test",
  GOOGLE_CLOUD_PROJECT: "demo-kost-uji",
  FIREBASE_WEB_API_KEY: "demo-kunci-web-uji",
  FIREBASE_AUTH_DOMAIN: "demo-kost-uji.firebaseapp.com",
  STORAGE_BUCKET: "demo-kost-uji-photos",
  KOST_ADDRESS: "Alamat uji",
};

describe("getSignInClientConfig", () => {
  it("gives the two Firebase web values and no emulator address without the emulator (R1.3)", () => {
    expect(getSignInClientConfig(env)).toEqual({
      apiKey: "demo-kunci-web-uji",
      authDomain: "demo-kost-uji.firebaseapp.com",
      authEmulatorUrl: null,
    });
  });

  it("follows the environment of each call, so one build serves every environment", () => {
    expect(getSignInClientConfig({ ...env, FIREBASE_WEB_API_KEY: "demo-kunci-lain" }).apiKey).toBe("demo-kunci-lain");
  });

  it("gives the emulator address only while FIREBASE_AUTH_EMULATOR_HOST is set (A1)", () => {
    expect(getSignInClientConfig({ ...env, FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" }).authEmulatorUrl).toBe(
      "http://127.0.0.1:9099",
    );
    expect(getSignInClientConfig({ ...env, FIREBASE_AUTH_EMULATOR_HOST: "  " }).authEmulatorUrl).toBeNull();
  });

  it("holds nothing else: no project, bucket, or other server value", () => {
    const keys = Object.keys(getSignInClientConfig({ ...env, FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" }));
    expect(keys.sort()).toEqual(["apiKey", "authDomain", "authEmulatorUrl"]);
  });

  it("refuses on Cloud Run with the emulator variable set, so the address never reaches a real page", () => {
    expect(() => getSignInClientConfig({ ...env, K_SERVICE: "kost-web", FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099" })).toThrow(
      ConfigError,
    );
  });

  it("refuses when a Firebase web value is missing", () => {
    expect(() => getSignInClientConfig({ ...env, FIREBASE_WEB_API_KEY: "" })).toThrow(ConfigError);
  });
});
