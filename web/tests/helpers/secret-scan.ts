// Scanner for keys, tokens, credentials, and Secret Manager references
// (task 57; requirements 2.8, 2.9). Used by tests/repo-secrets.test.ts and
// e2e/secrets-and-logs.spec.ts.
//
// A finding is only the file and the kind of finding. The matched text is
// never kept, returned, or printed, so a test failure cannot show a secret.
// The patterns are built from pieces, so this file does not match itself.

import { joined } from "./source-text";

export type SecretKind =
  | "pem-private-key"
  | "service-account-json"
  | "google-api-key"
  | "oauth-token"
  | "oauth-client-secret"
  | "secret-manager"
  | "key-file-name";

export type Finding = { file: string; kind: SecretKind };

const dashes = "-----";

const TEXT_PATTERNS: Array<[SecretKind, RegExp]> = [
  // A PEM private key with a body: a format string without one, as some
  // libraries hold, does not count.
  [
    "pem-private-key",
    new RegExp(`${dashes}BEGIN (?:[A-Z]+ )?${joined("PRIVATE", " KEY")}${dashes}(?:[A-Za-z0-9+/=]|\\\\n|\\r?\\n){64,}`),
  ],
  [
    "service-account-json",
    new RegExp(`"type"\\s*:\\s*"${joined("service", "_account")}"|"${joined("private", "_key")}"\\s*:\\s*"${dashes}BEGIN`),
  ],
  ["google-api-key", new RegExp(`${joined("AI", "za")}[0-9A-Za-z_\\-]{35}`)],
  ["oauth-token", new RegExp(`${joined("ya", "29")}\\.[0-9A-Za-z_\\-]{20,}`)],
  ["oauth-client-secret", new RegExp(`${joined("GOC", "SPX")}-[0-9A-Za-z_\\-]{20,}`)],
  [
    "secret-manager",
    new RegExp(
      [
        joined("secret", "manager\\.googleapis\\.com"),
        joined("@google-cloud/", "secret-manager"),
        joined("google\\.cloud\\.", "secretmanager"),
        joined("google-cloud-", "secret-manager"),
        joined("--set-", "secrets"),
        joined("--update-", "secrets"),
        joined("projects/[^/\\s\"']+/", "secrets/"),
      ].join("|"),
      "i",
    ),
  ],
];

// The key file names of web/.gcloudignore and ml/.gcloudignore.
const KEY_FILE_NAME = new RegExp(
  [
    "\\.pem$",
    "\\.key$",
    "-key\\.json$",
    `^${joined("service", "-account")}.*\\.json$`,
    `^${joined("credent", "ials")}.*\\.json$`,
    `^${joined("application_default_", "credentials")}\\.json$`,
  ].join("|"),
  "i",
);

export type ScanOptions = {
  // Kinds not looked for in this file, for example secret-manager in prose
  // documents that say the project uses no Secret Manager.
  skip?: readonly SecretKind[];
};

export function scanText(file: string, text: string, options: ScanOptions = {}): Finding[] {
  const skip = new Set(options.skip ?? []);
  return TEXT_PATTERNS.filter(([kind, pattern]) => !skip.has(kind) && pattern.test(text)).map(([kind]) => ({ file, kind }));
}

export function scanFileName(file: string): Finding[] {
  const name = file.split(/[\\/]/).pop() ?? file;
  return KEY_FILE_NAME.test(name) ? [{ file, kind: "key-file-name" }] : [];
}

// Values a test plants on purpose to see the scanner find them. Each is
// made up and has the shape of a real one, nothing more.
export const MADE_UP = {
  pem: `${dashes}BEGIN ${joined("PRIVATE", " KEY")}${dashes}\n${"QUJD".repeat(20)}\n${dashes}END ${joined("PRIVATE", " KEY")}${dashes}`,
  apiKey: `${joined("AI", "za")}${"x".repeat(35)}`,
  oauthToken: `${joined("ya", "29")}.${"y".repeat(30)}`,
  clientSecret: `${joined("GOC", "SPX")}-${"z".repeat(28)}`,
  serviceAccount: `{"type": "${joined("service", "_account")}"}`,
  secretManager: `https://${joined("secret", "manager.googleapis.com")}/v1`,
} as const;
