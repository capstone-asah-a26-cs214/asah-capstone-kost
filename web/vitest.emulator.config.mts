import { defineConfig } from "vitest/config";
import { emulatorConfig } from "./vitest.shared";

// `npm run test:emulator`, which starts the Auth, Firestore, and Storage
// emulators with `firebase emulators:exec` and sets their host variables for
// this process. Only tests under tests/emulator are collected.
export default defineConfig(emulatorConfig);
