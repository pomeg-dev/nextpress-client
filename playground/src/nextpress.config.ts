import { createNextpress } from "@pomeg-dev/nextpress-client";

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
  // Polylang slugs aren't always language codes: `eu` here is "English EU", which
  // has no hreflang code Google accepts, so it's tagged `en` and left out.
  locales: {
    default: "en",
    available: ["en", "fr", "eu"],
    tags: { eu: "en" },
    hreflang: { en: "en-GB", eu: false },
  },
  secret: process.env.NEXTPRESS_CLIENT_SECRET,
  // No `blocks` here: the registry is registered in nextpress.blocks.ts, which
  // only block-rendering routes import (the root layout imports this file).
  cacheWarmer: { blocks: ["core/paragraph", "core/heading", "acf/demo--hello"] },
  // Non-default spacing, so the check proves config reaches the core blocks.
  coreBlocks: { columnGap: "3rem", groupInnerClassName: "container py-4" },
  seo: {
    indexable: true,
    sitemaps: ["sitemap.xml", "page-sitemap.xml"],
  },
});

export const { getSettings, getPosts } = nextpress.data;
