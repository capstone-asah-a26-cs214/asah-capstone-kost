import { describe, expect, it } from "vitest";
import {
  INVALID_EMAIL_MESSAGE,
  MISSING_PASSWORD_MESSAGE,
  NETWORK_MESSAGE,
  passwordResetResult,
  RESET_FAILED_MESSAGE,
  RESET_SENT_MESSAGE,
  SIGN_IN_FAILED_MESSAGE,
  signInErrorMessage,
  TOO_MANY_REQUESTS_MESSAGE,
  USER_DISABLED_MESSAGE,
  WRONG_CREDENTIALS_MESSAGE,
} from "@/lib/sign-in-messages";

// admin-auth task 2 (R2.3, R2.4, R2.6 to R2.8, R2.13, R3.2 to R3.4, design
// A6): every Firebase Authentication code gets the application's own text.

describe("signInErrorMessage", () => {
  it("gives one message for an unknown email and a wrong password (R2.3)", () => {
    const messages = ["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"].map(signInErrorMessage);
    for (const message of messages) expect(message).toEqual({ message: WRONG_CREDENTIALS_MESSAGE });
    // The message does not say which part was wrong.
    expect(WRONG_CREDENTIALS_MESSAGE).toBe("Email atau kata sandi salah.");
  });

  it.each([
    ["auth/invalid-email", { message: INVALID_EMAIL_MESSAGE, field: "email" }],
    ["auth/missing-password", { message: MISSING_PASSWORD_MESSAGE, field: "password" }],
    ["auth/too-many-requests", { message: TOO_MANY_REQUESTS_MESSAGE }],
    ["auth/user-disabled", { message: USER_DISABLED_MESSAGE }],
    ["auth/network-request-failed", { message: NETWORK_MESSAGE }],
  ])("maps %s (R2.4, R2.6 to R2.8)", (code, expected) => {
    expect(signInErrorMessage(code)).toEqual(expected);
  });

  it("gives a general message for any other code", () => {
    for (const code of ["auth/internal-error", "auth/operation-not-allowed", "", "bukan-kode"]) {
      expect(signInErrorMessage(code)).toEqual({ message: SIGN_IN_FAILED_MESSAGE });
    }
  });

  it("asks to try later when sign-in is limited, and to check the connection when offline (R2.6, R2.7)", () => {
    expect(TOO_MANY_REQUESTS_MESSAGE).toMatch(/dibatasi/);
    expect(NETWORK_MESSAGE).toMatch(/sambungan/);
    expect(USER_DISABLED_MESSAGE).toMatch(/pemilik proyek/);
  });
});

describe("passwordResetResult", () => {
  it("gives the same success message for a registered and an unknown email (R3.2)", () => {
    expect(passwordResetResult(null)).toEqual({ ok: true, message: RESET_SENT_MESSAGE });
    expect(passwordResetResult("auth/user-not-found")).toEqual({ ok: true, message: RESET_SENT_MESSAGE });
    expect(RESET_SENT_MESSAGE).toMatch(/Bila email itu terdaftar/);
  });

  it("puts an invalid email on the email field (R3.3)", () => {
    expect(passwordResetResult("auth/invalid-email")).toEqual({ ok: false, message: INVALID_EMAIL_MESSAGE, field: "email" });
  });

  it.each(["auth/too-many-requests", "auth/network-request-failed", "auth/user-disabled", "auth/internal-error"])(
    "fails without a success message for %s (R3.4)",
    (code) => {
      const result = passwordResetResult(code);
      expect(result.ok).toBe(false);
      expect(result.message).not.toBe(RESET_SENT_MESSAGE);
      expect(result.message).toMatch(/coba lagi/i);
    },
  );

  it("gives the general failure for an unknown code", () => {
    expect(passwordResetResult("bukan-kode")).toEqual({ ok: false, message: RESET_FAILED_MESSAGE });
  });
});

describe("messages hold nothing a user typed (R2.13)", () => {
  it("are fixed texts that do not depend on the code beyond the table", () => {
    const typed = "pengelola-rahasia@example.test";
    expect(signInErrorMessage(typed).message).not.toContain(typed);
    expect(passwordResetResult(typed).message).not.toContain(typed);
  });
});
