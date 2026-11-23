import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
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

// Plus Jakarta Sans (SIL Open Font License 1.1), weights 400 to 800 from the
// variable file (docs/tampilan.md, "Huruf"). next/font downloads it during
// `npm run build` and serves it from /_next/static/media, so the browser asks
// nothing of Google (public-catalog R7.10). No new package: next/font is part
// of next.
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-plus-jakarta-sans",
});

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
    <html lang="id" className={plusJakartaSans.variable}>
      <body className="min-h-screen bg-page font-sans text-ink antialiased">
        {children}
        <Suspense>
          <RequestTime />
        </Suspense>
      </body>
    </html>
  );
}
