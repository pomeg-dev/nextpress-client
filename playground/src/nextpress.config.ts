import { createNextpress } from "@pomeg-dev/nextpress-client";
import { blocks } from "./blocks.registry.generated";

// Wired the way a real consumer wires it: values from env, nothing hardcoded.
// The check script sets these to point at the fixture WordPress server.
const apiUrl = process.env.NEXT_PUBLIC_API_URL;
if (!apiUrl) {
  throw new Error("NEXT_PUBLIC_API_URL is not set");
}

export const nextpress = createNextpress({
  apiUrl,
  // frontendUrl comes from the fixture `frontend_url` setting.
  trailingSlash: false,
  secret: process.env.NEXTPRESS_CLIENT_SECRET,
  blocks: {
    ...blocks,
    // A core-block override, guarded so it stays out of the browser bundle.
    ...(typeof window === "undefined"
      ? { "core/quote": () => import("@/blocks/quote") }
      : {}),
  },
  cacheWarmer: { blocks: ["core/paragraph", "core/heading", "acf/demo--hello"] },
  // Non-default spacing, so the check proves config reaches the core blocks.
  coreBlocks: { columnGap: "3rem", groupInnerClassName: "container py-4" },
  seo: {
    indexable: true,
    sitemaps: ["sitemap.xml", "page-sitemap.xml"],
  },
});

export const { getSettings, getPosts } = nextpress.data;
