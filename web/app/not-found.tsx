import Link from "next/link";

// The not-found page for every unmatched URL and for /kamar/{code} when the
// code is unknown, the room is a draft, or the room is inactive: all three get
// this same page (18.5, 18.10).
export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="text-xl font-semibold">Kamar atau halaman tidak ditemukan.</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Kamar ini mungkin sudah tidak tampil di katalog, atau tautannya salah.
      </p>
      <Link href="/" className="mt-4 inline-block text-sm font-medium underline">
        Kembali ke katalog
      </Link>
    </main>
  );
}
