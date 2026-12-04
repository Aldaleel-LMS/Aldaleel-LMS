import type { NextConfig } from "next";

// GitHub Pages serves a project site under /<repository>/. The Pages workflow sets
// NEXT_PUBLIC_BASE_PATH (for example "/Aldaleel-LMS"); it is empty for a custom domain.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // Static export: GitHub Pages hosts files only. Pages load their data in the
  // browser from Supabase; Row Level Security is what protects the data.
  output: "export",
  trailingSlash: true,
  basePath,
  assetPrefix: basePath || undefined,
  images: { unoptimized: true },
  cacheComponents: false,
  poweredByHeader: false,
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
