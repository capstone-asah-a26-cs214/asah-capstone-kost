import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PanelHeader } from "@/components/panel/panel-header";

// Layout of the manager panel. It does not check the session: a check in a
// layout is not enough (design "Alur login pengelola"). Every page.tsx here
// uses AdminGate instead, and a test fails for a page that does not.
//
// The header with "Keluar" (spec admin-auth R4.1, design A3) holds no
// manager or room data, so it is safe above AdminGate, and it also shows on
// the page whose session cannot be checked.

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function PanelLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <PanelHeader />
      <main className="mx-auto max-w-[480px] px-5 py-6 print:max-w-none print:p-0">{children}</main>
    </>
  );
}
