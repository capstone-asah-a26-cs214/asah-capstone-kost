import { describe, expect, it } from "vitest";
import { SIGNED_OUT_THIS_DEVICE_PATH } from "@/lib/server/auth";
import {
  SIGN_OUT_NOTICE_PARAM,
  SIGNED_OUT_THIS_DEVICE,
  SIGNED_OUT_THIS_DEVICE_NOTICE,
  signOutNoticeFor,
} from "@/lib/sign-out-notice";

// Task 29, requirement 8.18 and design T26: the sign-in page shows the
// application's own text only for keluar=perangkat-ini, ignores every other
// value, and never shows the value of the parameter.

describe("signOutNoticeFor (8.18, T26)", () => {
  it("gives the fixed notice for keluar=perangkat-ini", () => {
    expect(signOutNoticeFor("perangkat-ini")).toBe(SIGNED_OUT_THIS_DEVICE_NOTICE);
    expect(SIGNED_OUT_THIS_DEVICE_NOTICE).toMatch(/keluar di perangkat ini/);
  });

  it.each([
    ["no parameter", undefined],
    ["an empty value", ""],
    ["other letters", "PERANGKAT-INI"],
    ["a leading space", " perangkat-ini"],
    ["a trailing space", "perangkat-ini "],
    ["a longer value", "perangkat-ini-dan-lain"],
    ["markup", "<script>alert(1)</script>"],
    ["a message of someone else", "Akun Anda diblokir, hubungi 0812"],
    ["the parameter given twice", ["perangkat-ini", "perangkat-ini"]],
    ["the parameter given twice with another value", ["perangkat-ini", "lain"]],
    ["a list of one value", ["perangkat-ini"]],
  ])("ignores %s", (_name, value) => {
    expect(signOutNoticeFor(value)).toBeNull();
  });

  it("never returns text that holds the value it was given", () => {
    for (const value of ["perangkat-ini", "<b>x</b>", "Akun Anda diblokir"]) {
      const notice = signOutNoticeFor(value);
      if (notice !== null && value !== SIGNED_OUT_THIS_DEVICE) expect(notice).not.toContain(value);
      expect(notice === null || notice === SIGNED_OUT_THIS_DEVICE_NOTICE).toBe(true);
    }
  });

  it("is the parameter sign-out redirects with", () => {
    const url = new URL(SIGNED_OUT_THIS_DEVICE_PATH, "https://kost.example.test");
    expect(url.pathname).toBe("/pengelola/masuk");
    expect([...url.searchParams.keys()]).toEqual([SIGN_OUT_NOTICE_PARAM]);
    expect(signOutNoticeFor(url.searchParams.get(SIGN_OUT_NOTICE_PARAM) ?? undefined)).toBe(
      SIGNED_OUT_THIS_DEVICE_NOTICE,
    );
  });
});
