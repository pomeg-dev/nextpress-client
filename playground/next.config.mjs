import path from "node:path";
import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // The package ships TypeScript source.
  transpilePackages: ["@pomeg-dev/nextpress-client"],

  // Mission 2026 runs without trailing slashes; mirrored by `trailingSlash` in
  // nextpress.config.ts so the package's stripping path is exercised here.
  trailingSlash: false,

  // This app sits inside the package repo, which has its own lockfile. Pin the
  // root here so Next doesn't infer the repo root as the workspace.
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),

  async rewrites() {
    return [{ source: "/sitemap.xml", destination: "/api/sitemap-proxy/sitemap_index.xml" }];
  },
};

export default nextConfig;
