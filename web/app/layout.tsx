import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { publicFont } from "@/lib/fonts/public-font";
import { getConfig } from "@/lib/server/config";
import { siteMetadata } from "@/lib/server/site";
import "./globals.css";

// metadataBase comes from PUBLIC_BASE_URL (18.12). connection() makes the
// configuration be read when a request arrives, not when the build
// prerenders, so one build follows the value it is started with (2.7).
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  return siteMetadata(getConfig().publicBaseUrl);
}

// panel-figma-v4 R2.1 ([turunan PF2], owner, 11 December 2026): one family,
// Poppins 400/500/600/700 (lib/fonts/public-font.ts), loaded once here for
// every page: the public pages, the manager panel, the sign-in page, and the
// root error and not-found pages. Next.js preloads a font loaded in the root
// layout on every route (public-redesign Task 3); that is now intended, since
// every route uses it. Plus Jakarta Sans (panel) is gone. `font-sans` and
// `font-public` both read `--font-poppins` (globals.css).

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

// With Cache Components, metadata that waits for a request while the rest of
// a page could be prerendered is an error unless the page says it is dynamic
// on purpose. This marker renders nothing; inside Suspense it leaves the
// static shell of every page intact (generate-metadata.md, "With Cache
// Components").
async function RequestTime() {
  await connection();
  return null;
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={publicFont.variable}>
      <body className="min-h-screen bg-page font-sans text-ink antialiased">
        {children}
        <Suspense>
          <RequestTime />
        </Suspense>
      </body>
    </html>
  );
}
