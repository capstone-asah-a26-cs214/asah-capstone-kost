// Names of the manager panel shared by proxy.ts and lib/server/auth.ts. This
// module is not server-only and imports nothing, so proxy.ts can use it
// without loading the session code (8.11, design "`proxy.ts`").

// The session cookie set by the token exchange (8.1).
export const SESSION_COOKIE_NAME = "__session";

// The panel, where the token exchange sends the manager (8.1).
export const PANEL_PATH = "/pengelola";

// The sign-in page, where a request without a valid session goes (8.5, 8.10).
export const SIGN_IN_PATH = "/pengelola/masuk";
