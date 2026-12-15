import type { NextConfig } from "next";
import { resolveSiteUrl } from "./lib/site-url";

const { warning } = resolveSiteUrl(process.env);
if (warning && process.env.NODE_ENV === "production") console.warn(`\n⚠ ${warning}\n`);

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
