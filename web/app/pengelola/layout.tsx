import type { ReactNode } from "react";
import { panelFont } from "@/lib/fonts/panel-font";

// Every manager page (/pengelola/masuk and the panel) keeps Plus Jakarta Sans
// (public-redesign R5.1, R5.3). The font is set here rather than in the root
// layout, so the public pages never download it. `contents` keeps the wrapper
// out of the layout boxes; the font variable and the family still inherit.
// This layout checks nothing: every panel page checks the session itself.
export default function ManagerLayout({ children }: { children: ReactNode }) {
  return <div className={`${panelFont.variable} contents font-sans`}>{children}</div>;
}
