import Link from "next/link";
import { ArrowLeftIcon } from "@/components/ui/icons";
import { ROOMS_PAGE_PATH } from "./room-list";

// The way back from the add-room and edit pages (panel-figma-v4 R5.8, R12.1,
// R13.1; [turunan PF24]; Figma 82:496, 86:1160). These pages have no bottom
// tabs below 1024 px, so this link is their way out: a 44 px round arrow
// button below 1024 px, and from 1024 px a blue text link with the arrow.
// Its name is "Kembali ke daftar kamar" at every width.

export const BACK_TO_ROOMS_LABEL = "Kembali ke daftar kamar";

export function BackToRoomsLink() {
  return (
    <Link
      href={ROOMS_PAGE_PATH}
      data-testid="back-to-rooms"
      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-strong lg:h-auto lg:min-h-11 lg:w-auto lg:justify-start lg:gap-2 lg:rounded-none lg:bg-transparent lg:text-[15px] lg:leading-5 lg:font-semibold lg:text-primary lg:underline lg:underline-offset-4 lg:hover:text-primary-strong"
    >
      <ArrowLeftIcon className="h-5 w-5 shrink-0" />
      <span className="sr-only lg:not-sr-only">{BACK_TO_ROOMS_LABEL}</span>
    </Link>
  );
}
