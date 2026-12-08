import type { NextConfig } from "next";

const storageUrl = process.env.NEXT_PUBLIC_STORAGE_URL ? new URL(process.env.NEXT_PUBLIC_STORAGE_URL) : null;

const nextConfig: NextConfig = {
  // Every page here depends on the visitor (currency, sign-in), so we use
  // classic request-time rendering instead of Cache Components.
  cacheComponents: false,
  poweredByHeader: false,
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["pdf-lib"],
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      // Book covers in Neon Object Storage (public bucket only).
      { protocol: "https", hostname: "*.storage.c-8.us-east-1.aws.neon.tech", pathname: "/public/covers/**" },
      ...(storageUrl ? [{ protocol: "https" as const, hostname: storageUrl.hostname, pathname: "/public/covers/**" }] : []),
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
