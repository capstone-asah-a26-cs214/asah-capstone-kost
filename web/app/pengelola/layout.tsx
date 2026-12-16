import type { ReactNode } from "react";
import "@/components/panel/motion.css";

// Every manager page (/pengelola/masuk and the panel). Since panel-figma-v4
// Task 2 (R2.1) the font is Poppins from the root layout, like the public
// pages; Plus Jakarta Sans and its variable are gone. `contents` keeps the
// wrapper out of the layout boxes; the family still inherits.
// This layout checks nothing: every panel page checks the session itself.
export default function ManagerLayout({ children }: { children: ReactNode }) {
  return <div data-panel="" className="contents font-sans">{children}</div>;
}
