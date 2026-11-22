import { z } from "zod";

// The fields of the sign-in form and of the password reset form on
// /pengelola/masuk (spec admin-auth, R2.4 and R3.3). They are checked in the
// browser before Firebase Authentication is asked; the server never sees
// them, because only the ID token is sent to kost-web (R2.11).
//
// The email is tidied (spaces at both ends removed) before it is checked.
// The password is kept exactly as typed: a space may be part of it.

export const EMAIL_REQUIRED_MESSAGE = "Isi email akun pengelola.";
export const EMAIL_FORMAT_MESSAGE = "Tulis email dengan format yang benar, misalnya nama@contoh.com.";
export const PASSWORD_REQUIRED_MESSAGE = "Isi kata sandi.";

const emailSchema = z
  .string({ error: EMAIL_REQUIRED_MESSAGE })
  .trim()
  .min(1, { error: EMAIL_REQUIRED_MESSAGE })
  .pipe(z.email({ error: EMAIL_FORMAT_MESSAGE }));

const passwordSchema = z.string({ error: PASSWORD_REQUIRED_MESSAGE }).min(1, { error: PASSWORD_REQUIRED_MESSAGE });

export const signInSchema = z.strictObject({ email: emailSchema, password: passwordSchema });
export const passwordResetSchema = z.strictObject({ email: emailSchema });

export type SignInInput = z.output<typeof signInSchema>;
export type PasswordResetInput = z.output<typeof passwordResetSchema>;
