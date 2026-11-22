import { describe, expect, it } from "vitest";
import { toFieldErrors } from "@/lib/schemas/errors";
import {
  EMAIL_FORMAT_MESSAGE,
  EMAIL_REQUIRED_MESSAGE,
  PASSWORD_REQUIRED_MESSAGE,
  passwordResetSchema,
  signInSchema,
} from "@/lib/schemas/sign-in";

// admin-auth task 2 (R2.4, R3.3): the fields are checked in the browser
// before Firebase Authentication is asked, with one message per field.

function errors(result: ReturnType<typeof signInSchema.safeParse> | ReturnType<typeof passwordResetSchema.safeParse>) {
  return result.success ? [] : toFieldErrors(result.error);
}

describe("signInSchema", () => {
  it("accepts an email and a password, and trims only the email", () => {
    const result = signInSchema.safeParse({ email: "  pengelola@example.test ", password: " sandi dengan spasi " });
    expect(result.success).toBe(true);
    expect(result.data).toEqual({ email: "pengelola@example.test", password: " sandi dengan spasi " });
  });

  it.each([
    ["an empty email", { email: "", password: "x" }, [{ field: "email", message: EMAIL_REQUIRED_MESSAGE }]],
    ["an email of spaces", { email: "   ", password: "x" }, [{ field: "email", message: EMAIL_REQUIRED_MESSAGE }]],
    ["an email without @", { email: "pengelola", password: "x" }, [{ field: "email", message: EMAIL_FORMAT_MESSAGE }]],
    ["an empty password", { email: "a@example.test", password: "" }, [{ field: "password", message: PASSWORD_REQUIRED_MESSAGE }]],
    [
      "both empty",
      { email: "", password: "" },
      [
        { field: "email", message: EMAIL_REQUIRED_MESSAGE },
        { field: "password", message: PASSWORD_REQUIRED_MESSAGE },
      ],
    ],
  ])("rejects %s with a message on the field (R2.4)", (_label, input, expected) => {
    expect(errors(signInSchema.safeParse(input))).toEqual(expected);
  });

  it("rejects missing fields and unknown fields", () => {
    expect(errors(signInSchema.safeParse({}))).toEqual([
      { field: "email", message: EMAIL_REQUIRED_MESSAGE },
      { field: "password", message: PASSWORD_REQUIRED_MESSAGE },
    ]);
    expect(signInSchema.safeParse({ email: "a@example.test", password: "x", admin: true }).success).toBe(false);
  });

  it("never puts what was typed into a message (R2.13)", () => {
    const typed = "bukan-email-rahasia";
    for (const { message } of errors(signInSchema.safeParse({ email: typed, password: "" }))) {
      expect(message).not.toContain(typed);
    }
  });
});

describe("passwordResetSchema", () => {
  it("accepts a trimmed email (R3.3)", () => {
    expect(passwordResetSchema.safeParse({ email: " a@example.test " }).data).toEqual({ email: "a@example.test" });
  });

  it.each([
    ["", EMAIL_REQUIRED_MESSAGE],
    ["bukan-email", EMAIL_FORMAT_MESSAGE],
  ])("rejects %j with a message on the email field (R3.3)", (email, message) => {
    expect(errors(passwordResetSchema.safeParse({ email }))).toEqual([{ field: "email", message }]);
  });

  it("takes no password", () => {
    expect(passwordResetSchema.safeParse({ email: "a@example.test", password: "x" }).success).toBe(false);
  });
});
