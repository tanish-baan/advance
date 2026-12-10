import type { NextConfig } from "next";

const config: NextConfig = {
  distDir: process.env.ADVANCE_FORK_DEMO === "1" ? ".next/fork" : ".next",
  // The shared config package ships TypeScript source.
  transpilePackages: ["@aevum-kit/aevum","@advance/core"],
  // the idle dev badge is a fixed element over the page; errors still show
  devIndicators: false,
};

export default config;
