import { isolateFromGoogleCredentials } from "../helpers/no-google-credentials";
import { EMULATOR_HOST_VARIABLES, EMULATOR_PROJECT_ID, TEST_ENV } from "./helpers";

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

// Run without Google credentials (21.4): no GOOGLE_APPLICATION_CREDENTIALS, an
// empty gcloud config folder, and no metadata server lookup. The same helper
// isolates the unit tests and the end-to-end tests (task 61). Without
// credentials, the Firestore gRPC client would otherwise ask the GCE metadata
// server for its universe domain (google-gax createStub -> getUniverseDomain)
// and print MetadataLookupWarning off Google Cloud.
isolateFromGoogleCredentials(process.env);

// The configuration that lib/server/config.ts requires, with demo values only.
// K_SERVICE is removed so the Cloud Run emulator guard never fires here.
delete process.env.K_SERVICE;
Object.assign(process.env, TEST_ENV);
