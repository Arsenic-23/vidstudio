import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Heavy/native packages must not be bundled by webpack — they ship native
  // .node binaries (Remotion compositor) or spawn Chromium (Puppeteer) and are
  // loaded at runtime on the server instead.
  serverExternalPackages: [
    "@remotion/renderer",
    "@remotion/bundler",
    "puppeteer",
    "puppeteer-core",
    "puppeteer-extra",
    "puppeteer-extra-plugin-stealth",
    "jsdom",
  ],
};

export default nextConfig;
