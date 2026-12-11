"use client";

import Link from "next/link";

// Shown when a page fails, for example when Firestore cannot be reached while
// reading a room (7.9). The message never shows the error itself.
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto max-w-[480px] px-5 py-8">
      <h1 className="text-[26px] leading-tight font-extrabold">Data kamar sedang tidak bisa dimuat.</h1>
      <p className="mt-2 text-sm text-ink-2">Coba lagi beberapa saat lagi.</p>
      <div className="mt-4 flex gap-4 text-sm font-medium">
        <button type="button" onClick={() => retry()} className="inline-flex min-h-11 items-center text-primary underline hover:text-primary-strong">
          Coba lagi
        </button>
        <Link href="/" className="inline-flex min-h-11 items-center text-primary underline hover:text-primary-strong">
          Kembali ke katalog
        </Link>
      </div>
    </main>
  );
}
