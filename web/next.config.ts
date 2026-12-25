import type { NextConfig } from "next";

const pollIntervalMs = Number(process.env.WATCH_POLL_MS) || undefined;

const config: NextConfig = {
  output: "standalone",
  // Vercel's resizer (/_next/image) answers 404 when the site is one of several services, so /media makes pictures smaller itself.
  images: { loader: "custom", loaderFile: "./src/lib/picture.ts" },
  agentRules: false,
  watchOptions: { pollIntervalMs },
  experimental: { agentUpgrade: false },
};

export default config;
