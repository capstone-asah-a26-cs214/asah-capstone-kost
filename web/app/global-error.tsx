"use client";

import { publicFont } from "@/lib/fonts/public-font";
import "./globals.css";

// Replaces the root layout when the layout itself fails, so it has its own
// <html> and <body>. Metadata exports are not supported here; the title is a
// React <title> element. A plain link is used, because the app may not be
// able to navigate client-side in this state. It sets the same Poppins
// variable as the root layout (panel-figma-v4 R2.1).
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="id" className={publicFont.variable}>
      <body className="min-h-screen bg-page font-sans text-ink antialiased">
        <title>Terjadi gangguan | Kost Umik Susi</title>
        <main className="mx-auto max-w-[480px] px-5 py-8">
          <h1 className="text-[26px] leading-tight font-extrabold">Halaman sedang tidak bisa dimuat.</h1>
          <p className="mt-2 text-sm text-ink-2">Coba lagi beberapa saat lagi.</p>
          <div className="mt-4 flex gap-4 text-sm font-medium">
            <button type="button" onClick={() => retry()} className="inline-flex min-h-11 items-center text-primary underline hover:text-primary-strong">
              Coba lagi
            </button>
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- the router may be broken here */}
            <a href="/" className="inline-flex min-h-11 items-center text-primary underline hover:text-primary-strong">
              Kembali ke katalog
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
