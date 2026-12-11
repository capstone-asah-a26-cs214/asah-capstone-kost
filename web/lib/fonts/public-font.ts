import { Poppins } from "next/font/google";

// public-figma-v4 R1.2–R1.6 (owner decision K2, 10 December 2026; replaces
// Atkinson Hyperlegible of public-redesign K5): Poppins on the public pages
// only, weights 400, 500, 600, and 700, the ones the Figma "v4 Biru" type
// styles use. Poppins is not a variable font, so each weight is its own file.
// panel-figma-v4 R2.1 (owner, 11 December 2026): every page uses it, so the
// root layout (app/layout.tsx) and the root error page (app/global-error.tsx)
// set it; the module keeps its name.
// SIL Open Font License 1.1, "Copyright 2020 The Poppins Project Authors"
// (google/fonts ofl/poppins METADATA.pb, `license: "OFL"`, and OFL.txt, read
// 10 December 2026; docs/tampilan.md, "Huruf"). next/font downloads the files
// during `npm run build` and serves them from /_next/static/media, so the
// browser asks nothing of Google (public-catalog R7.10).
export const publicFont = Poppins({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-poppins",
});
