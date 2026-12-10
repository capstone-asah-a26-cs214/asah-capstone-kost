import { Plus_Jakarta_Sans } from "next/font/google";

// Plus Jakarta Sans (SIL Open Font License 1.1), weights 400 to 800 from the
// variable file (docs/tampilan.md, "Huruf"), for the manager pages only
// (app/pengelola/layout.tsx). next/font downloads it during `npm run build` and serves
// it from /_next/static/media, so the browser asks nothing of Google
// (public-catalog R7.10). Moved here from app/layout.tsx by public-redesign
// R5.3, so the public pages, which use Poppins (public-figma-v4), never load it.
export const panelFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-plus-jakarta-sans",
});
