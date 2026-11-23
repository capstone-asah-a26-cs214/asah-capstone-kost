// The refusal shared by scripts/create-admin.ts, scripts/seed-sample-room.ts,
// and scripts/migrate-facilities.ts (requirement 10.12, design T66, task 62).
// Against a real project a script
// runs with the Google credentials of whoever runs it, and Application Default
// Credentials take the file GOOGLE_APPLICATION_CREDENTIALS points at before a
// gcloud login. That file is usually a service account key, which this repo
// never uses (CLAUDE.md sections 11 and 12). So a script that would write to a
// real project stops while the variable is set. Against the emulators it runs
// as before.
//
// The message names the variable only. Its value is a path on the machine of
// whoever runs the script and is never printed. The value can come from the
// terminal or from web/.env.local, which the npm scripts read (T67), so the
// message names both places (owner, 23 November 2026).

export const KEY_FILE_VARIABLE = "GOOGLE_APPLICATION_CREDENTIALS";

// The file the npm scripts read, as the manager sees it from the repo root.
export const ENV_FILE_NAME = "web/.env.local";

// [turunan] Wording of the refusal.
export const KEY_FILE_REFUSAL =
  `${KEY_FILE_VARIABLE} terisi. Skrip ini tidak memakai berkas kunci untuk proyek sungguhan. ` +
  `Kosongkan variabel itu di terminal dan di ${ENV_FILE_NAME}, lalu jalankan lagi. Tidak ada yang diubah.`;

// The refusal when the variable has a value, otherwise null. An empty value
// counts as not set, as it does for Application Default Credentials.
export function keyFileRefusal(env: Readonly<Record<string, string | undefined>> = process.env): string | null {
  return env[KEY_FILE_VARIABLE] ? KEY_FILE_REFUSAL : null;
}
