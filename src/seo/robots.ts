import type { MetadataRoute } from "next";
import type { NextpressContext } from "../config";
import { resolveFrontendUrl, warnMissingFrontendUrl } from "../utils/url";
import { slugForHost } from "../i18n/localize-url";
import { createLocaleUrlsResolver } from "../i18n/locale-urls";

/** Fetches settings when `config.frontendUrl` isn't set (see `resolveFrontendUrl`). */
type GetSettings = (keys: string[]) => Promise<any>;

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
 * is never indexed. The frontend URL is `config.frontendUrl` when set, else the
 * WordPress `frontend_url` setting (decision #1 / §6c) — no Vercel-URL guessing;
 * project-specific disallow paths and the sitemap file list come from config,
 * never baked into the package. `robots` is async because the settings fallback
 * fetches (Next supports an async `robots.ts` default export). With per-locale
 * domains, a request on a mapped host lists that host's sitemaps.
 */
export function createRobots(
  ctx: NextpressContext,
  getSettings: GetSettings
): () => Promise<MetadataRoute.Robots> {
  const localeUrls = createLocaleUrlsResolver(ctx, getSettings);

  return async function robots(): Promise<MetadataRoute.Robots> {
    const seo = ctx.seo;

    // Not a production deploy → keep the whole site out of every index.
    if (!seo?.indexable) {
      return { rules: [{ userAgent: "*", disallow: "/" }] };
    }

    let base = await resolveFrontendUrl(ctx.frontendUrl, getSettings);

    // Per-locale domains: list the sitemaps of the host this request is on.
    // `next/headers` is loaded lazily so this module stays client-importable.
    const { domains } = await localeUrls();
    if (domains) {
      const { headers } = await import("next/headers");
      const h = await headers();
      const slug = slugForHost(h.get("x-forwarded-host") ?? h.get("host"), domains);
      if (slug) base = domains[slug];
    }
    const extraDisallow = seo.robotsDisallow ?? [];
    const sitemapNames = seo.sitemaps ?? DEFAULT_SITEMAPS;

    const rules: MetadataRoute.Robots["rules"] = [
      ...AI_BOT_RULES,
      { userAgent: "*", allow: "/", disallow: "/private/" },
      ...RSC_DISALLOW,
      ...extraDisallow.map((path) => ({ userAgent: "*", disallow: path })),
    ];

    // Sitemap lines need an absolute URL. Without one, still serve the rules —
    // a failing robots.txt in production is worse than missing sitemap hints.
    if (!base) {
      warnMissingFrontendUrl("seo.robots", "Serving robots.txt without sitemap lines.");
      return { rules };
    }

    return { rules, sitemap: sitemapNames.map((name) => `${base}/${name}`) };
  };
}
