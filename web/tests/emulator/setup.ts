import { EMULATOR_HOST_VARIABLES, EMULATOR_PROJECT_ID } from "./helpers";

// Fail loudly instead of passing silently when this config is run without the
// emulators, or when it could point at anything other than a demo project.
const missing = EMULATOR_HOST_VARIABLES.filter((name) => !process.env[name]);
if (missing.length > 0) {
  throw new Error(
    `Emulator tests need the Firebase emulators. Missing: ${missing.join(", ")}. ` +
      "Run them with `npm run test:emulator` (or `npm run test:all`).",
  );
}

if (!EMULATOR_PROJECT_ID.startsWith("demo-")) {
  throw new Error("Emulator tests must use a project ID that starts with demo-.");
}

const project = process.env.GCLOUD_PROJECT;
if (project && project !== EMULATOR_PROJECT_ID) {
  throw new Error(
    `GCLOUD_PROJECT is ${project}, expected ${EMULATOR_PROJECT_ID}. ` +
      "Start the emulators with `npm run test:emulator`.",
  );
}
