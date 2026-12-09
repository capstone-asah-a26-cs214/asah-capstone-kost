import "server-only";

import { revalidatePath } from "next/cache";
import { roomCodeSchema } from "@/lib/schemas/room";

// The one place that refreshes pages after a save (9.7, 17.1; design.md,
// "Render dan revalidasi"). Room data is read from Firestore on every
// request and never cached across requests (17.4), so this is about the
// router cache in the browser and the manager's own view staying fresh.
//
// Paths, T38 [turunan] (node_modules/next/dist/docs/01-app/03-api-reference/
// 04-functions/revalidatePath.md: a literal path takes no type; "layout"
// covers every page below it):
// - "/" for the catalogue;
// - "/kamar/{code}" for the room that changed, with the code tidied as
//   everywhere else, so " a-01 " is the page /kamar/A-01;
// - "/pengelola" as a layout, for every page of the panel.
// A code that cannot be a room code has no page; then only the catalogue
// and the panel are refreshed.

export const CATALOGUE_PATH = "/";
export const FAQ_PUBLIC_PATH = "/biaya-dan-aturan";
export const PANEL_LAYOUT_PATH = "/pengelola";

export function roomPagePath(code: string): string {
  return `/kamar/${code}`;
}

export function revalidateRoomPages(code: unknown): void {
  revalidatePath(CATALOGUE_PATH);
  const parsed = roomCodeSchema.safeParse(code);
  if (parsed.success) revalidatePath(roomPagePath(parsed.data));
  revalidatePath(PANEL_LAYOUT_PATH, "layout");
}

// For adminAction(): a panel action whose handler returns the code of the
// room it changed passes this as its revalidate argument (T39).
export function revalidateAfterRoomChange(_input: unknown, data: { code: string }): void {
  revalidateRoomPages(data.code);
}

// Saving siteSettings/kostProfile refreshes the catalogue, which shows the
// gender in its H1 and the electricity fact (public-refresh R1.11), and the
// manager panel layout.
export function revalidateAfterKostProfileChange(): void {
  revalidatePath(CATALOGUE_PATH);
  revalidatePath(PANEL_LAYOUT_PATH, "layout");
}

// Saving or toggling an FAQ entry refreshes the catalogue (conditional FAQ link),
// /biaya-dan-aturan, and the manager panel layout (spec kost-faq R2.3, R2.4).
export function revalidateAfterFaqChange(): void {
  revalidatePath(CATALOGUE_PATH);
  revalidatePath(FAQ_PUBLIC_PATH);
  revalidatePath(PANEL_LAYOUT_PATH, "layout");
}

// Adding a maintenance note or changing its status affects manager panel
// pages only: /pengelola/perawatan, the dashboard card, and the monthly
// summary (spec maintenance-log R4, R6, R7). Never the public catalogue.
export function revalidateAfterMaintenanceChange(): void {
  revalidatePath(PANEL_LAYOUT_PATH, "layout");
}

// For read-only panel actions (such as what-if market price simulation) that
// write nothing to Firestore and need no path revalidation.
export function revalidateNothing(): void {}
