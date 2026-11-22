// Messages of the sign-in form and the password reset form (spec admin-auth,
// design "Pesan" and A6). Firebase Authentication answers in the browser
// with an error code; the page shows the application's own text for it,
// never the text of the error, and never what the manager typed (R2.13).
//
// Pure, with no Firebase import, so the mapping is tested by unit tests.
// Codes are those of @firebase/auth 1.13.11. The real project, with email
// enumeration protection, answers a wrong email or password with
// auth/invalid-credential; the emulator answers EMAIL_NOT_FOUND or
// INVALID_PASSWORD, which the library turns into auth/user-not-found and
// auth/wrong-password. All three give one message (R2.3).

export type MessageField = "email" | "password";
export type FormMessage = { message: string; field?: MessageField };

export const WRONG_CREDENTIALS_MESSAGE = "Email atau kata sandi salah.";
export const INVALID_EMAIL_MESSAGE = "Email tidak dikenali sebagai alamat email yang sah. Periksa penulisannya.";
export const MISSING_PASSWORD_MESSAGE = "Isi kata sandi.";
export const TOO_MANY_REQUESTS_MESSAGE =
  "Terlalu banyak percobaan. Masuk sedang dibatasi; coba lagi beberapa menit lagi.";
export const USER_DISABLED_MESSAGE = "Akun ini dinonaktifkan. Hubungi pemilik proyek.";
export const NETWORK_MESSAGE = "Tidak bisa terhubung ke layanan masuk. Periksa sambungan, lalu coba lagi.";
export const SIGN_IN_FAILED_MESSAGE = "Masuk gagal. Coba lagi.";

export const RESET_SENT_MESSAGE =
  "Bila email itu terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim. Periksa kotak masuk dan folder spam.";
export const RESET_LIMITED_MESSAGE =
  "Terlalu banyak permintaan. Permintaan dibatasi sementara; coba lagi beberapa menit lagi.";
export const RESET_NETWORK_MESSAGE =
  "Tidak bisa terhubung ke layanan masuk. Permintaan belum terkirim. Periksa sambungan, lalu coba lagi.";
export const RESET_FAILED_MESSAGE = "Permintaan belum terkirim. Coba lagi.";

const WRONG_CREDENTIALS_CODES = new Set(["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password"]);

export function signInErrorMessage(code: string): FormMessage {
  if (WRONG_CREDENTIALS_CODES.has(code)) return { message: WRONG_CREDENTIALS_MESSAGE };
  switch (code) {
    case "auth/invalid-email":
      return { message: INVALID_EMAIL_MESSAGE, field: "email" };
    case "auth/missing-password":
      return { message: MISSING_PASSWORD_MESSAGE, field: "password" };
    case "auth/too-many-requests":
      return { message: TOO_MANY_REQUESTS_MESSAGE };
    case "auth/user-disabled":
      return { message: USER_DISABLED_MESSAGE };
    case "auth/network-request-failed":
      return { message: NETWORK_MESSAGE };
    default:
      return { message: SIGN_IN_FAILED_MESSAGE };
  }
}

// The result of a password reset request: `code` is null when Firebase
// accepted it. An unknown address counts as accepted, so the screen is the
// same for a registered and an unregistered email (R3.2).
export function passwordResetResult(code: string | null): FormMessage & { ok: boolean } {
  if (code === null || code === "auth/user-not-found") return { ok: true, message: RESET_SENT_MESSAGE };
  switch (code) {
    case "auth/invalid-email":
      return { ok: false, message: INVALID_EMAIL_MESSAGE, field: "email" };
    case "auth/too-many-requests":
      return { ok: false, message: RESET_LIMITED_MESSAGE };
    case "auth/network-request-failed":
      return { ok: false, message: RESET_NETWORK_MESSAGE };
    default:
      return { ok: false, message: RESET_FAILED_MESSAGE };
  }
}
