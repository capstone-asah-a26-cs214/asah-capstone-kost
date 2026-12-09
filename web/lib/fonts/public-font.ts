import { Atkinson_Hyperlegible } from "next/font/google";

// public-redesign R5.1–R5.5 (owner decision K5): Atkinson Hyperlegible on the
// public pages only, weights 400 and 700 (the family has no others). SIL Open
// Font License 1.1, "Copyright 2020 Braille Institute of America, Inc."
// (google/fonts ofl/atkinsonhyperlegible METADATA.pb and OFL.txt, read
// 10 December 2026; docs/tampilan.md, "Huruf"). next/font downloads the files
// during `npm run build` and serves them from /_next/static/media, so the
// browser asks nothing of Google (public-catalog R7.10). Kept in its own module
// so only app/(public)/layout.tsx imports it, and the panel never loads it.
export const publicFont = Atkinson_Hyperlegible({
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-atkinson",
});
