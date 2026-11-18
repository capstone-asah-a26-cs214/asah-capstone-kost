"use client";

import Link from "next/link";

// Shown when a page fails, for example when Firestore cannot be reached while
// reading a room (7.9). The message never shows the error itself.
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="text-xl font-semibold">Data kamar sedang tidak bisa dimuat.</h1>
      <p className="mt-2 text-sm text-neutral-600">Coba lagi beberapa saat lagi.</p>
      <div className="mt-4 flex gap-4 text-sm font-medium">
        <button type="button" onClick={() => retry()} className="underline">
          Coba lagi
        </button>
        <Link href="/" className="underline">
          Kembali ke katalog
        </Link>
      </div>
    </main>
  );
}
