import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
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

// No font is loaded here (public-redesign R5.3): the public pages load
// Poppins in app/(public)/layout.tsx (public-figma-v4), and the manager pages load
// Plus Jakarta Sans in app/pengelola/layout.tsx (lib/fonts), so no public page
// downloads the panel family. Until a font variable is set, `font-sans` falls
// back to the system sans-serif (globals.css). The root error pages load no
// font on purpose: Next.js puts a font loaded there into the font preloads
// of every route, public pages included (public-redesign Task 3).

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
    <html lang="id">
      <body className="min-h-screen bg-page font-sans text-ink antialiased">
        {children}
        <Suspense>
          <RequestTime />
        </Suspense>
      </body>
    </html>
  );
}
