import type { NextConfig } from "next";

const pollIntervalMs = Number(process.env.WATCH_POLL_MS) || undefined;

const config: NextConfig = {
  output: "standalone",
  // Vercel's resizer (/_next/image) answers 404 when the site is one of several services, so /media makes pictures smaller itself.
  images: { loader: "custom", loaderFile: "./src/lib/picture.ts" },
  poweredByHeader: false,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        // Nobody can put the market in a frame on their own page and have people click in it.
        { key: "X-Frame-Options", value: "DENY" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        {
          key: "Permissions-Policy",
          value: "camera=(), microphone=(), geolocation=()",
        },
      ],
    },
    {
      // Uploaded photos have a stricter one of their own.
      source: "/((?!media/).*)",
      headers: [
        {
          key: "Content-Security-Policy",
          value:
            "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
        },
      ],
    },
  ],
  agentRules: false,
  watchOptions: { pollIntervalMs },
  experimental: { agentUpgrade: false },
};

export default config;
