import Link from "next/link";
import { ROOMS_PAGE_PATH } from "@/components/rooms/room-list";

// The edit page for a code that does not exist (room-management R3.2).

export default function RoomNotFound() {
  return (
    <section className="space-y-3">
      <h1 className="text-xl font-semibold">Kamar tidak ditemukan.</h1>
      <p className="text-sm text-neutral-600">Periksa kode kamar, atau pilih kamar dari daftar.</p>
      <Link
        href={ROOMS_PAGE_PATH}
        className="inline-flex min-h-11 items-center rounded border border-neutral-500 px-4 text-base font-medium"
      >
        Ke daftar kamar
      </Link>
    </section>
  );
}
