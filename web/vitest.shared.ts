import { fileURLToPath } from "node:url";
import { configDefaults, type ViteUserConfig } from "vitest/config";

// Shared by vitest.config.mts (`npm test`) and vitest.emulator.config.mts
// (`npm run test:emulator`). Kept in a .ts file so tests and both configs can
// import it without .mts import paths, which the Next.js type check rejects.

const root = fileURLToPath(new URL("./", import.meta.url));
const serverOnlyStub = fileURLToPath(
  new URL("./tests/stubs/server-only.ts", import.meta.url),
);

// Tests that need the Firebase emulators live here. `npm test` never collects
// them; `npm run test:emulator` runs them through vitest.emulator.config.mts.
export const EMULATOR_TESTS_DIR = "tests/emulator";

const resolve: ViteUserConfig["resolve"] = {
  alias: [
    { find: /^@\//, replacement: root },
    // The real "server-only" package throws outside the Next.js build, so
    // modules under lib/server could not be imported by tests without this.
    { find: /^server-only$/, replacement: serverOnlyStub },
  ],
};

export const unitConfig: ViteUserConfig = {
  resolve,
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    exclude: [...configDefaults.exclude, `${EMULATOR_TESTS_DIR}/**`],
    // No Google credential of this machine is visible to a unit test (21.4).
    setupFiles: ["tests/setup-unit.ts"],
  },
};

export const emulatorConfig: ViteUserConfig = {
  resolve,
  test: {
    environment: "node",
    include: [`${EMULATOR_TESTS_DIR}/**/*.test.ts`],
    exclude: [...configDefaults.exclude],
    // All files share one set of emulators and clear their data, so they run
    // one at a time.
    fileParallelism: false,
    // Fails the run when the emulator host variables are missing.
    setupFiles: [`${EMULATOR_TESTS_DIR}/setup.ts`],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
};
