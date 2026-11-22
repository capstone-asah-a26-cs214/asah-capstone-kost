import { existsSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { KEY_FILE_VARIABLE } from "./helpers/no-google-credentials";

// Task 61 (21.4): the unit tests run without any Google credential, even on a
// machine with a gcloud login or Application Default Credentials. The setup
// file tests/setup-unit.ts does this for every unit test file.

describe("the unit test process", () => {
  it("runs the unit tests without Google credentials (21.4)", () => {
    expect(process.env[KEY_FILE_VARIABLE]).toBeUndefined();
    const configDir = process.env.CLOUDSDK_CONFIG;
    expect(configDir).toBeTruthy();
    expect(existsSync(configDir!) && statSync(configDir!).isDirectory()).toBe(true);
    expect(readdirSync(configDir!)).toEqual([]);
    expect(process.env.METADATA_SERVER_DETECTION).toBe("none");
  });
});
