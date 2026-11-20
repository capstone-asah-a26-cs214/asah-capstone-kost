import { connection } from "next/server";
import type { ReactNode } from "react";
import { requireAdmin, type Session } from "@/lib/server/auth";
import { AppError, AUTH_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";

// The session check of every panel page (8.5, 8.9, design "Halaman panel").
// It runs before the content of the page is rendered, so the content never
// renders without a valid session:
// - without a valid session, requireAdmin() goes to /pengelola/masuk;
// - when the session cannot be checked, only the fixed retry message below
//   renders: no panel data, no name or email, no redirect, and the cookie is
//   kept (a page cannot change cookies);
// - any other error goes on to error.tsx.
// Use it inside <Suspense>: it reads the request's cookie. The status of the
// response is 200 either way (Cache Components, design "Status halaman
// gagal").

export async function AdminGate({ children }: { children: (session: Session) => ReactNode | Promise<ReactNode> }) {
  // Waits for a real request, as loadPublicRoom does (task 18). Without it,
  // Next.js runs the session check while prerendering /pengelola, and the
  // Admin SDK's use of Date.now() is refused there
  // (blocking-prerender-current-time, found in task 32).
  await connection();
  let session: Session;
  try {
    session = await requireAdmin();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") return <SessionUnavailable />;
    throw error;
  }
  return <>{await children(session)}</>;
}

export const SESSION_UNAVAILABLE_TITLE = "Sesi belum bisa diperiksa";

function SessionUnavailable() {
  return (
    <section role="alert" className="rounded border border-amber-300 bg-amber-50 p-4">
      <h1 className="text-lg font-semibold">{SESSION_UNAVAILABLE_TITLE}</h1>
      <p className="mt-2 text-sm text-neutral-700">{AUTH_UNAVAILABLE_MESSAGE}</p>
      <p className="mt-2 text-sm text-neutral-700">Muat ulang halaman ini untuk mencoba lagi.</p>
    </section>
  );
}
