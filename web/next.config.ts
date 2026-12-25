import type { NextConfig } from "next";

const pollIntervalMs = Number(process.env.WATCH_POLL_MS) || undefined;

const config: NextConfig = {
  output: "standalone",
  // Vercel's resizer (/_next/image) answers 404 when the site is one of several services, so pictures go out as they are.
  images: { unoptimized: true },
  agentRules: false,
  watchOptions: { pollIntervalMs },
  experimental: { agentUpgrade: false },
};

export default config;
