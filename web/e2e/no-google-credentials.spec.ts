import { existsSync, readdirSync, statSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { KEY_FILE_VARIABLE } from "../tests/helpers/no-google-credentials";
import { SERVER_ENV } from "./env";

// Task 61 (21.4): neither the Playwright worker nor the standalone servers
// can find a Google credential on this machine. playwright.config.ts isolates
// its own process, which the workers inherit, and every server gets
// SERVER_ENV on top of that environment.

function expectEmptyFolder(dir: string | undefined): void {
  expect(dir).toBeTruthy();
  expect(existsSync(dir!) && statSync(dir!).isDirectory()).toBe(true);
  expect(readdirSync(dir!)).toEqual([]);
}

test("runs the end-to-end tests without Google credentials (21.4)", () => {
  expect(process.env[KEY_FILE_VARIABLE]).toBeUndefined();
  expectEmptyFolder(process.env.CLOUDSDK_CONFIG);
  expect(process.env.METADATA_SERVER_DETECTION).toBe("none");
});

test("starts the servers without Google credentials (21.4)", () => {
  // An empty value counts as not set for google-auth-library, and it also
  // overrides a value the server would otherwise inherit.
  expect(SERVER_ENV[KEY_FILE_VARIABLE]).toBe("");
  expectEmptyFolder(SERVER_ENV.CLOUDSDK_CONFIG);
  expect(SERVER_ENV.METADATA_SERVER_DETECTION).toBe("none");
});
