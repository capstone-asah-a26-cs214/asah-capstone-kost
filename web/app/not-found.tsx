import Link from "next/link";

// The not-found page for every unmatched URL and for /kamar/{code} when the
// code is unknown, the room is a draft, or the room is inactive: all three get
// this same page (18.5, 18.10).
export default function NotFound() {
  return (
    <main className="mx-auto max-w-[480px] px-5 py-8">
      <h1 className="text-[26px] leading-tight font-extrabold">Kamar atau halaman tidak ditemukan.</h1>
      <p className="mt-2 max-w-[70ch] text-sm text-ink-2">
        Kamar ini mungkin sudah tidak tampil di katalog, atau tautannya salah.
      </p>
      <Link href="/" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-accent underline hover:text-accent-hover">
        Kembali ke katalog
      </Link>
    </main>
  );
}
