import type { Metadata } from "next";
import type { ReactNode } from "react";

// Layout of the manager panel. It does not check the session: a check in a
// layout is not enough (design "Alur login pengelola"). Every page.tsx here
// uses AdminGate instead, and a test fails for a page that does not.

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function PanelLayout({ children }: { children: ReactNode }) {
  return <main className="mx-auto max-w-md px-4 py-6">{children}</main>;
}
