import type { NextConfig } from "next";

const pollIntervalMs = Number(process.env.WATCH_POLL_MS) || undefined;

const config: NextConfig = {
  output: "standalone",
  agentRules: false,
  watchOptions: { pollIntervalMs },
  experimental: { agentUpgrade: false },
};

export default config;
