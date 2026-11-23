import { describe, expect, it } from "vitest";
import { KEY_FILE_REFUSAL, KEY_FILE_VARIABLE, keyFileRefusal } from "@/scripts/key-file-guard";

// Task 62 (10.12): the refusal the account and sample room scripts give for a
// real project while GOOGLE_APPLICATION_CREDENTIALS is set. The value used here
// is a made-up path.

const MADE_UP_PATH = "C:\\uji\\kunci-buatan-tidak-ada-7f3e.json";

describe("keyFileRefusal", () => {
  it("names the variable without its value when it is set (10.12)", () => {
    const message = keyFileRefusal({ [KEY_FILE_VARIABLE]: MADE_UP_PATH });
    expect(message).toBe(KEY_FILE_REFUSAL);
    expect(message).toContain("GOOGLE_APPLICATION_CREDENTIALS");
    expect(message).toContain("Tidak ada yang diubah.");
    expect(message).not.toContain(MADE_UP_PATH);
    expect(message).not.toContain("kunci-buatan");
  });

  it("asks to empty the variable in the terminal and in web/.env.local, where the npm scripts read it (T66, T67)", () => {
    const message = keyFileRefusal({ [KEY_FILE_VARIABLE]: MADE_UP_PATH });
    expect(message).toContain("Kosongkan variabel itu di terminal dan di web/.env.local");
    expect(message).not.toContain("terminal ini");
    expect(message).not.toContain(MADE_UP_PATH);
  });

  it("gives nothing when the variable is empty or not set (10.12)", () => {
    expect(keyFileRefusal({})).toBeNull();
    expect(keyFileRefusal({ [KEY_FILE_VARIABLE]: "" })).toBeNull();
    expect(keyFileRefusal({ [KEY_FILE_VARIABLE]: undefined })).toBeNull();
  });
});
