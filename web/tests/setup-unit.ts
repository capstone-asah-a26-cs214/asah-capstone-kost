import { isolateFromGoogleCredentials } from "./helpers/no-google-credentials";

// Setup file of `npm test` (vitest.shared.ts, unitConfig). Every unit test
// file runs without any Google credential of this machine (21.4, task 61);
// tests/no-google-credentials.test.ts fails when this is not done.
isolateFromGoogleCredentials(process.env);
