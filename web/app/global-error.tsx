"use client";

import "./globals.css";

// Replaces the root layout when the layout itself fails, so it has its own
// <html> and <body>. Metadata exports are not supported here; the title is a
// React <title> element. A plain link is used, because the app may not be
// able to navigate client-side in this state.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-white font-sans text-neutral-900 antialiased">
        <title>Terjadi gangguan | Kost Umik Susi</title>
        <main className="mx-auto max-w-md px-4 py-8">
          <h1 className="text-xl font-semibold">Halaman sedang tidak bisa dimuat.</h1>
          <p className="mt-2 text-sm text-neutral-600">Coba lagi beberapa saat lagi.</p>
          <div className="mt-4 flex gap-4 text-sm font-medium">
            <button type="button" onClick={() => retry()} className="underline">
              Coba lagi
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the router may be broken here */}
            <a href="/" className="underline">
              Kembali ke katalog
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
