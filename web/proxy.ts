import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, SIGN_IN_PATH } from "@/lib/panel-routes";

// Sends a request for a panel page that carries no session cookie straight
// to the sign-in page (8.10). This is a convenience, not a check: the cookie
// is not verified here and nothing calls Firebase. Every panel page, action,
// and route handler checks the session itself (8.5, 8.11, design "`proxy.ts`").

// [turunan] T29: only page requests are redirected. A Server Action is a POST
// to the page it is used on; it goes on to adminAction(), which refuses it as
// UNAUTHENTICATED in the shape of an action result. A 307 would send the POST
// again to the sign-in page.
const REDIRECTED_METHODS = new Set(["GET", "HEAD"]);

function isSignInPath(pathname: string): boolean {
  return pathname === SIGN_IN_PATH || pathname.startsWith(`${SIGN_IN_PATH}/`);
}

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const hasCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  if (REDIRECTED_METHODS.has(request.method) && !isSignInPath(pathname) && !hasCookie) {
    return NextResponse.redirect(new URL(SIGN_IN_PATH, request.url));
  }
  return NextResponse.next();
}

// Only the panel. API routes, public pages, photos, and /health never reach
// proxy.ts (8.11). The value must be a literal: Next.js reads it at build time.
export const config = {
  matcher: "/pengelola/:path*",
};
