import type { MetadataRoute } from "next";

// robots.txt (18.9): crawlers stay out of the manager pages. It reads no
// environment, so it is static.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/pengelola" },
  };
}
