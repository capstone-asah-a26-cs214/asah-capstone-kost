import { connection } from "next/server";
import type { ReactNode } from "react";
import { requireAdmin, type Session } from "@/lib/server/auth";
import { AppError, AUTH_UNAVAILABLE_MESSAGE } from "@/lib/server/errors";
import { SignOutButton } from "./sign-out-button";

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
    <section role="alert" className="rounded-2xl border border-card-line bg-surface p-4 text-ink">
      <h1 className="text-[18px] leading-[26px] font-semibold">{SESSION_UNAVAILABLE_TITLE}</h1>
      <p className="mt-2 text-sm">{AUTH_UNAVAILABLE_MESSAGE}</p>
      <p className="mt-2 text-sm">Muat ulang halaman ini untuk mencoba lagi.</p>
      {/* panel-figma-v4 [turunan PF14]: the old header always held "Keluar";
          below 1024 px this page has no other one, and signing out here
          still works (admin-auth R4.3, A3). The button holds no data. */}
      <div className="mt-3">
        <SignOutButton variant="row" />
      </div>
    </section>
  );
}
