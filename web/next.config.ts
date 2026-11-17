import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // One self-contained server bundle for the Cloud Run image.
  output: "standalone",
  // Room data is read from Firestore on every request; nothing opts into
  // 'use cache' (see design.md, "Render dan revalidasi").
  cacheComponents: true,
};

export default nextConfig;
