import { defineConfig } from "vitest/config";
import { unitConfig } from "./vitest.shared";

// `npm test`: unit tests only. Tests under tests/emulator are not collected.
export default defineConfig(unitConfig);
