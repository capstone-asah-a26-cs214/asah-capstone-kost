import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // One self-contained server bundle for the Cloud Run image.
  output: "standalone",
  // Room data is read from Firestore on every request; nothing opts into
  // 'use cache' (see design.md, "Render dan revalidasi").
  cacheComponents: true,
  // Links prefetch one reusable App Shell per route; URL-specific content
  // streams in after navigation. Owner decision, 17 November 2026.
  partialPrefetching: true,
};

export default nextConfig;
