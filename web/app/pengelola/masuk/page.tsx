import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LoginForm } from "@/components/sign-in/login-form";
import { getSession, PANEL_PATH } from "@/lib/server/auth";
import { getSignInClientConfig } from "@/lib/server/sign-in-config";
import { SIGN_OUT_NOTICE_PARAM, signOutNoticeFor } from "@/lib/sign-out-notice";

// /pengelola/masuk, the sign-in page of the manager (spec admin-auth R1,
// design "Halaman /pengelola/masuk"). It is outside the (panel) group, so it
// has no AdminGate. It reads no Firestore, Storage, or manager data (R1.2):
// its only server call is getSession().
//
// The shell (heading and the <noscript> note) is sent first; the part that
// reads the request sits inside Suspense with a loading view. A valid
// session without the `keluar` parameter goes to the panel (R1.6); because
// streaming has started, that redirect happens in the browser, as for
// requireAdmin(). Without a session, or when it cannot be checked, the form
// is shown and the cookie is left alone (R1.7). The two Firebase web values
// reach the browser only here, as props of the form (R1.3).

const SIGN_IN_TITLE = "Masuk pengelola";
const NO_SCRIPT_NOTE = "Masuk membutuhkan JavaScript. Aktifkan JavaScript di browser, lalu muat ulang halaman ini.";

export const metadata: Metadata = {
  title: SIGN_IN_TITLE,
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto max-w-md px-4 py-6">
      <h1 className="text-xl font-semibold">{SIGN_IN_TITLE}</h1>
      <p className="mt-1 text-sm text-neutral-600">Halaman ini hanya untuk pengelola Kost Umik Susi.</p>
      <noscript>
        <p className="mt-4 rounded border border-amber-300 bg-amber-50 p-3 text-sm">{NO_SCRIPT_NOTE}</p>
      </noscript>
      <div className="mt-6">
        <Suspense fallback={<SignInLoading />}>
          <SignInContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

function SignInLoading() {
  return (
    <p role="status" className="text-sm text-neutral-600">
      Memuat halaman masuk… (membutuhkan JavaScript)
    </p>
  );
}

async function SignInContent({ searchParams }: { searchParams: SearchParams }) {
  // Waits for a real request, as AdminGate does: the session check must not
  // run while the build prerenders.
  await connection();
  const keluar = (await searchParams)[SIGN_OUT_NOTICE_PARAM];
  const session = await getSession();
  if (session.status === "valid" && keluar === undefined) redirect(PANEL_PATH);

  const notice = signOutNoticeFor(keluar);
  return (
    <>
      {notice ? (
        <p role="status" className="mb-4 rounded border border-neutral-300 bg-neutral-50 p-3 text-sm">
          {notice}
        </p>
      ) : null}
      <LoginForm config={getSignInClientConfig()} />
    </>
  );
}
