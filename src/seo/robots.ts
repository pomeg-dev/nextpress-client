import type { MetadataRoute } from "next";
import type { NextpressContext } from "../config";

// The array element of `MetadataRoute.Robots["rules"]` (its `userAgent` is
// required, unlike the single-rule form).
type RobotsRuleArray = Extract<NonNullable<MetadataRoute.Robots["rules"]>, readonly unknown[]>;
type RobotsRule = RobotsRuleArray[number];

// The canonical AI-crawler policy every Nextpress site ships: let the search-style
// assistants in, keep the training-only crawlers out. Generic — no project paths
// (those arrive via `config.seo.robotsDisallow`).
const AI_BOT_RULES: RobotsRule[] = [
  { userAgent: "OAI-SearchBot", allow: "/" },
  { userAgent: "ChatGPT-User", allow: "/" },
  { userAgent: "PerplexityBot", allow: "/" },
  { userAgent: "FirecrawlAgent", allow: "/" },
  { userAgent: "AndiBot", allow: "/" },
  { userAgent: "ExaBot", allow: "/" },
  { userAgent: "PhindBot", allow: "/" },
  { userAgent: "YouBot", allow: "/" },
  { userAgent: "GPTBot", disallow: "/" },
  { userAgent: "CCBot", disallow: "/" },
  { userAgent: "Google-Extended", disallow: "/" },
];

// Next's RSC navigation requests carry `_rsc` query params; keep them out of the
// index. Generic to every Next app.
const RSC_DISALLOW: RobotsRule[] = [
  { userAgent: "*", disallow: "/*?_rsc=*" },
  { userAgent: "*", disallow: "/*&_rsc=*" },
];

const DEFAULT_SITEMAPS = ["sitemap.xml", "post-sitemap.xml", "page-sitemap.xml"];

/**
 * Build the `robots.ts` route handler, bound to config. A consumer's route is
 * one line: `export default nextpress.seo.robots`.
 *
 * `config.seo.indexable` replaces the boilerplate's `VERCEL_ENV === "production"`
 * env read (design rule 3) — the consumer resolves it and passes it in. When it's
 * false (staging, previews) everything is disallowed so a non-production deploy
 * is never indexed. The frontend URL comes from `config.frontendUrl` (explicit,
 * no Vercel-URL guessing — decision #1); project-specific disallow paths and the
 * sitemap file list come from config, never baked into the package.
 */
export function createRobots(ctx: NextpressContext): () => MetadataRoute.Robots {
  return function robots(): MetadataRoute.Robots {
    const seo = ctx.seo;

    // Not a production deploy → keep the whole site out of every index.
    if (!seo?.indexable) {
      return { rules: [{ userAgent: "*", disallow: "/" }] };
    }

    if (!ctx.frontendUrl) {
      throw new Error(
        "[nextpress] seo.robots needs `frontendUrl` to build sitemap URLs. Set it in createNextpress({ frontendUrl })."
      );
    }

    const base = ctx.frontendUrl;
    const extraDisallow = seo.robotsDisallow ?? [];
    const sitemapNames = seo.sitemaps ?? DEFAULT_SITEMAPS;

    return {
      rules: [
        ...AI_BOT_RULES,
        { userAgent: "*", allow: "/", disallow: "/private/" },
        ...RSC_DISALLOW,
        ...extraDisallow.map((path) => ({ userAgent: "*", disallow: path })),
      ],
      sitemap: sitemapNames.map((name) => `${base}/${name}`),
    };
  };
}
