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
  // File tracing copies sharp's .node file but not libvips next to it (found
  // in task 18), so sharp and its platform packages are copied whole into the
  // standalone output. In the image only the Linux packages are installed.
  // Pattern from the Next.js docs (output.md) [turunan].
  outputFileTracingIncludes: {
    "/*": ["./node_modules/sharp/**/*", "./node_modules/@img/**/*"],
  },
};

export default nextConfig;
