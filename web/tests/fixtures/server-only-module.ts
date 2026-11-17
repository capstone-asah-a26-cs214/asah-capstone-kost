// Stand-in for a module under web/lib/server: it carries the same
// "server-only" marker, so the test setup can prove such modules load.
import "server-only";

export const marker = "loaded";
