import Link from "next/link";
import { ROOMS_PAGE_PATH } from "@/components/rooms/room-list";
import { secondaryButtonClass } from "@/components/ui/form-styles";

// The edit page for a code that does not exist (room-management R3.2), as a
// white card of the v4 panel (panel-figma-v4 R13; [turunan PF25]).

export default function RoomNotFound() {
  return (
    <section className="space-y-3 rounded-2xl border border-card-line bg-surface p-4 lg:p-5">
      <h1 className="text-[22px] leading-7 font-bold text-ink lg:text-[30px] lg:leading-9">Kamar tidak ditemukan.</h1>
      <p className="text-[14px] leading-5 text-ink-2">Periksa kode kamar, atau pilih kamar dari daftar.</p>
      <Link href={ROOMS_PAGE_PATH} className={`${secondaryButtonClass} w-full sm:w-auto`}>
        Ke daftar kamar
      </Link>
    </section>
  );
}
