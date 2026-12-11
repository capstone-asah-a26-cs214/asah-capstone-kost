import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { LoginForm } from "@/components/sign-in/login-form";
import { ArrowRightIcon, HomeIcon } from "@/components/ui/icons";
import { getSession, PANEL_PATH } from "@/lib/server/auth";
import { getSignInClientConfig } from "@/lib/server/sign-in-config";
import { PANEL_NAME_LABEL } from "@/lib/panel-nav";
import { KOST_NAME } from "@/lib/server/site";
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

// [turunan A14] The one sentence under the heading, and the note under the
// card (R1.10).
const SIGN_IN_INTRO = "Masuk untuk memperbarui data dan foto kamar.";
const MANAGER_ONLY_NOTE = `Halaman ini hanya untuk pengelola ${KOST_NAME}.`;
const CATALOG_LINK_LABEL = "Lihat katalog kamar";

// Layout of Figma frame 28:3 (panel-figma-v4 R6.1, design 6.6): one white
// card in the middle of the page holds the blue 48 px logo with the kost
// name and "Panel pengelola", the heading and one sentence, and the form.
// The note and the catalogue link sit under the card. Both are part of the
// shell, outside Suspense, so they show without a session and without
// JavaScript (admin-auth R1.10). No panel navigation here (R6.5): the page is
// outside the (panel) group.
export default function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="flex min-h-svh justify-center px-5 py-8 sm:items-center">
      <div className="w-full max-w-[420px]">
        <div className="rounded-2xl border border-card-line bg-surface p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary text-surface">
              <HomeIcon className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] leading-6 font-semibold text-ink">{KOST_NAME}</p>
              <p className="text-[13px] leading-[18px] text-ink-2">{PANEL_NAME_LABEL}</p>
            </div>
          </div>
          <h1 className="mt-6 text-[26px] leading-[34px] font-bold">{SIGN_IN_TITLE}</h1>
          <p className="mt-1 text-[15px] leading-6 text-ink-2">{SIGN_IN_INTRO}</p>
          <noscript>
            <p className="mt-4 rounded-xl border border-card-line bg-page p-3 text-sm">{NO_SCRIPT_NOTE}</p>
          </noscript>
          <div className="mt-6">
            <Suspense fallback={<SignInLoading />}>
              <SignInContent searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
        <p className="mt-6 text-[13px] text-ink-3">{MANAGER_ONLY_NOTE}</p>
        <Link
          href="/"
          className="mt-1 inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-primary hover:text-primary-strong"
        >
          {CATALOG_LINK_LABEL}
          <ArrowRightIcon />
        </Link>
      </div>
    </main>
  );
}

function SignInLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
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
        <p role="status" className="mb-4 rounded-xl border border-card-line bg-page p-3 text-sm">
          {notice}
        </p>
      ) : null}
      <LoginForm config={getSignInClientConfig()} />
    </>
  );
}
