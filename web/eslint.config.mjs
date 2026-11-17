import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Import boundaries (requirements 1.5, 1.7, 1.8, 1.12). Each entry is a
// regular expression matched against the import specifier.
const SDK = {
  regex:
    "^(firebase-admin|@google-cloud|google-auth-library|googleapis|@googleapis)(/|$)",
  message:
    "The Admin SDK and Google Cloud libraries may only be imported under lib/server, scripts, tests, and e2e.",
};
const HARNESS = {
  regex: "^(@|\\.{1,2})/(.*/)?(scripts|tests|e2e)(/|$)",
  message: "Application code must not import from scripts, tests, or e2e.",
};
const SERVER = {
  regex: "^(@/lib/server|(\\.\\./)+server)(/|$)",
  message: "lib/schemas must not import from lib/server.",
};
const FIREBASE_CLIENT = {
  regex: "^(@/lib/|\\.{1,2}/(.*/)?)firebase-client(\\.ts)?$",
  message:
    "lib/firebase-client may only be imported by the login form component.",
};

// `no-restricted-imports` covers static imports and re-exports. The syntax
// selectors add `import("...")` and `require("...")` with a literal name.
// Specifiers computed at runtime are not caught by lint.
function boundary(...restrictions) {
  return {
    "no-restricted-imports": [
      "error",
      {
        patterns: restrictions.map(({ regex, message }) => ({ regex, message })),
      },
    ],
    "no-restricted-syntax": [
      "error",
      ...restrictions.flatMap(({ regex, message }) => {
        const pattern = regex.replaceAll("/", "\\/");
        return [
          { selector: `ImportExpression[source.value=/${pattern}/]`, message },
          {
            selector: `CallExpression[callee.name='require'][arguments.0.value=/${pattern}/]`,
            message,
          },
        ];
      }),
    ],
  };
}

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
  {
    // Default for every file, including root config files.
    files: ["**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}"],
    rules: boundary(SDK),
  },
  {
    // Application code.
    files: [
      "app/**",
      "components/**",
      "lib/**",
      "instrumentation.ts",
      "proxy.ts",
      "next.config.ts",
    ],
    rules: boundary(SDK, HARNESS, FIREBASE_CLIENT),
  },
  {
    files: ["lib/schemas/**"],
    rules: boundary(SDK, HARNESS, FIREBASE_CLIENT, SERVER),
  },
  {
    // The only application code allowed to use the Admin SDK.
    files: ["lib/server/**"],
    rules: boundary(HARNESS, FIREBASE_CLIENT),
  },
  {
    // The login form is the only importer of lib/firebase-client.
    files: ["components/**/login-form.tsx"],
    rules: boundary(SDK, HARNESS),
  },
  {
    // Never bundled for the browser; these need the Admin SDK.
    files: ["scripts/**", "tests/**", "e2e/**"],
    rules: {
      "no-restricted-imports": "off",
      "no-restricted-syntax": "off",
    },
  },
]);

export default eslintConfig;
