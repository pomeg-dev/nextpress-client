/**
 * Config types, defaults and validation for `createNextpress`.
 *
 * Design rules (see CLAUDE.md): the package never reads `process.env`. Every
 * value arrives here through config. Required values throw at startup if
 * missing, and there are no hardcoded fallbacks for secrets.
 *
 * This is the v1 target shape, grown module by module. Fields land as the
 * modules that need them are extracted; see RECONCILIATION.md.
 */

import { generateSettingsKeys } from "./i18n/settings-keys";
import type { BlockRegistry } from "./blocks/types";

export interface NextpressLocalesConfig {
  /** Default locale slug, e.g. `"en"`. */
  default: string;
  /** All locale slugs the site serves, including the default. */
  available: string[];
  /**
   * Language tag (BCP 47) per slug, for `<html lang>` and date formatting.
   * Polylang slugs are URL prefixes, not language codes (`eu` alone means
   * Basque), so map any that aren't: `{ eu: "en", "en-intl": "en" }`. Slugs not
   * listed are used as their own tag.
   */
  tags?: Record<string, string>;
  /**
   * hreflang code(s) per slug, when they differ from `tags`. Google only accepts
   * an ISO 639-1 language with an optional ISO 3166-1 alpha-2 country (`en`,
   * `en-GB`); it ignores UN M.49 regions (`en-150`) and reserved codes (`EU`).
   * `false` leaves the language out of hreflang (e.g. "English EU", which has no
   * valid code); an array lists several codes for the same page. The default
   * language's URL is also emitted as `x-default`.
   */
  hreflang?: Record<string, string | string[] | false>;
  /**
   * Serve a language from its own origin instead of a prefix on the default
   * one: `{ ie: "https://example.ie" }`. Overrides the WordPress
   * `locale_domains` setting. The consumer's next.config does the routing
   * (redirect `/<slug>/*` to the origin, rewrite it back); the package makes
   * canonical, hreflang, og:url, links, sitemaps and robots agree. Omit to keep
   * every URL as it is today. Invalid entries warn once and disable the map.
   */
  domains?: Record<string, string>;
  /**
   * Fill in `tags` (and so hreflang) for slugs that have no explicit entry from
   * the WordPress `languages` setting (each Polylang language's locale, e.g.
   * `en_IE` → `en-IE`). Explicit `tags` and `hreflang` still win; locales that
   * aren't a valid language(-region) code are ignored. Default `false`: slugs
   * without an entry are used as their own tag, as before.
   */
  tagsFromWordPress?: boolean;
}

export interface NextpressSettingsConfig {
  /** Extra settings keys to fetch and cache-tag, beyond the generated base. */
  extraKeys?: string[];
}

export interface NextpressRevalidateConfig {
  /** Shared secret required on the revalidate endpoint. No fallback. */
  secret: string;
  /** Extra cache tags the consumer wants to allow for revalidation. */
  extraTags?: string[];
}

export interface NextpressSitemapConfig {
  /** `max-age` (seconds) on a successful sitemap response. Default 300. */
  cacheMaxAge?: number;
  /** `stale-while-revalidate` (seconds) on a sitemap response. Default 3600. */
  staleWhileRevalidate?: number;
}

export interface NextpressSeoConfig {
  /**
   * Whether this deploy should be indexed. The consumer resolves it (e.g.
   * `process.env.VERCEL_ENV === "production"`) and passes it in — no env read in
   * the package. When false, `robots` disallows everything so a staging/preview
   * deploy is never indexed.
   */
  indexable?: boolean;
  /** Extra `Disallow:` paths for `*`, beyond the generic defaults. */
  robotsDisallow?: string[];
  /**
   * Sitemap file names appended to `frontendUrl` (e.g. `"post-sitemap.xml"`).
   * Defaults to `sitemap.xml`, `post-sitemap.xml`, `page-sitemap.xml`.
   */
  sitemaps?: string[];
}

export interface NextpressAnalyticsConfig {
  /** GTM container id (e.g. `"GTM-XXXXXX"`). Omit to mount no tag manager. */
  gtmId?: string;
  /**
   * Resolve a page-type label from a pathname (for analytics dimensions).
   * Overrides the generic default so a consumer can map its own routes
   * (e.g. `/news/` → `"article"`) without baking them into the package.
   */
  pageType?: (pathname: string) => string;
}

export interface NextpressCacheWarmerConfig {
  /**
   * Block names to pre-resolve before first render (e.g. `"core/paragraph"`,
   * `"acf/<theme>--hero"`). Lives in config so the list is per-consumer — no
   * brand block names baked into the package (the old boilerplate hardcoded a
   * client's `acf/sommet--*` blocks). `nextpress.blocks.warm()` reads this.
   */
  blocks?: string[];
}

/**
 * Spacing defaults for the core blocks. They used to be hardcoded, and the
 * values differ by site (boilerplate and Mission 2025: `2rem` and
 * `container py-8`; Mission 2026: `4rem` and `container py-4`). Override here,
 * not by forking the core block.
 */
export interface NextpressCoreBlocksConfig {
  /** `core/columns` gap when the block sets none. Default `"2rem"`. */
  columnGap?: string;
  /** Class of the inner container of a `core/group` with a background. Default `"container py-8"`. */
  groupInnerClassName?: string;
  /**
   * `sizes` for `core/image`, chosen by the block's alignment. Each key is a
   * full `sizes` string (e.g. `"(min-width: 1080px) 1080px, 100vw"`). An
   * alignment with no entry keeps the legacy
   * `"(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"`.
   */
  imageSizes?: {
    /** `align: "full"`. */
    full?: string;
    /** `align: "wide"`. */
    wide?: string;
    /** Default, left, right and center: the content column. */
    content?: string;
  };
}

export interface NextpressConfig {
  /** WordPress base URL, e.g. `https://cms.example.com`. Required. */
  apiUrl: string;
  /** Public site URL, explicit — no env-precedence guessing. */
  frontendUrl?: string;
  /**
   * Mirror of the consumer's `next.config` `trailingSlash`. Default `true`
   * (boilerplate and Mission 2025): Yoast redirect targets get a trailing slash
   * and WordPress URLs are left as they come. Set `false` on a site that runs
   * `trailingSlash: false` (Mission 2026): the package then strips the slash
   * from redirect targets, canonical, og:url and hreflang URLs, so none of them
   * points at a URL that Next 308s to its slashless form.
   */
  trailingSlash?: boolean;
  /**
   * Unified shared secret (`NEXTPRESS_CLIENT_SECRET`). When set, the package
   * derives per-purpose subkeys from it (HMAC) for preview-token signing and the
   * revalidate webhook — one env var, cryptographically separated. The WordPress
   * plugin must derive the same values. `previewSecret` / `revalidate.secret`
   * still work as legacy overrides and are accepted alongside this during a
   * rollout. No fallback — if nothing is configured, preview/revalidate throw.
   */
  secret?: string;
  /** Legacy preview token signing secret (raw HMAC key). Prefer `secret`. */
  previewSecret?: string;
  revalidate?: NextpressRevalidateConfig;
  sitemap?: NextpressSitemapConfig;
  settings?: NextpressSettingsConfig;
  /** Omit for single-language sites. */
  locales?: NextpressLocalesConfig;
  /**
   * @deprecated Pass the registry to `nextpress.blocks.register()` from
   * `src/nextpress.blocks.ts` instead. Passed here, it is imported by
   * `nextpress.config.ts`, which the root layout imports, so Next ships every
   * `"use client"` theme block (and its dependencies) to every page.
   */
  blocks?: BlockRegistry;
  /** Block names to pre-warm before first render. Omit to warm nothing. */
  cacheWarmer?: NextpressCacheWarmerConfig;
  /** Spacing defaults for the core blocks (see `NextpressCoreBlocksConfig`). */
  coreBlocks?: NextpressCoreBlocksConfig;
  /** Google Tag Manager id and page-type resolution. Omit to disable analytics. */
  analytics?: NextpressAnalyticsConfig;
  /** `robots.ts` policy: indexability, extra disallows, sitemap file names. */
  seo?: NextpressSeoConfig;
}

export const DEFAULT_SITEMAP_CACHE = {
  cacheMaxAge: 300,
  staleWhileRevalidate: 3600,
} as const;

/**
 * Resolved, validated values shared with every module. Built once by
 * `createNextpress` and threaded into each module factory. Grows as modules
 * land; the data layer needs `apiUrl` and `settingsKeys`.
 */
export interface NextpressContext {
  /** API base URL, trailing slash stripped. */
  apiUrl: string;
  /** Public site URL, trailing slash stripped. Required by the sitemap proxy. */
  frontendUrl?: string;
  /** Whether the site's URLs end in a slash (`config.trailingSlash`, default true). */
  trailingSlash: boolean;
  /** Settings keys eligible to be used as cache tags by `getSettings`. */
  settingsKeys: string[];
  /** Revalidate endpoint secret and extra allowed tags. */
  revalidate?: NextpressRevalidateConfig;
  /** Resolved sitemap cache durations (defaults applied). */
  sitemap: Required<NextpressSitemapConfig>;
  /** Unified shared secret; per-purpose subkeys are derived from it (§6b). */
  secret?: string;
  previewSecret?: string;
  locales?: NextpressLocalesConfig;
  /** Consumer block registry, merged over core defaults by the blocks module. */
  blocks?: BlockRegistry;
  /** Block names to pre-warm; `nextpress.blocks.warm()` uses this by default. */
  cacheWarmer?: NextpressCacheWarmerConfig;
  /** Core-block spacing overrides; the blocks apply their own defaults. */
  coreBlocks?: NextpressCoreBlocksConfig;
  /** Resolved analytics config (GTM id, page-type resolver). */
  analytics?: NextpressAnalyticsConfig;
  /** Resolved SEO config (robots indexability, disallows, sitemap names). */
  seo?: NextpressSeoConfig;
}

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

/**
 * Validate config and resolve it into the shared context. Throws on missing
 * required values rather than falling back to anything.
 */
export function resolveConfig(config: NextpressConfig): NextpressContext {
  if (!config || typeof config.apiUrl !== "string" || config.apiUrl.trim() === "") {
    throw new Error(
      "[nextpress] `apiUrl` is required. Pass your WordPress base URL to createNextpress({ apiUrl })."
    );
  }

  // Base settings keys plus per-locale variants from `config.locales` and the
  // consumer's extras (see i18n/settings-keys).
  const settingsKeys = generateSettingsKeys(config);

  return {
    apiUrl: stripTrailingSlash(config.apiUrl.trim()),
    frontendUrl: config.frontendUrl ? stripTrailingSlash(config.frontendUrl.trim()) : undefined,
    trailingSlash: config.trailingSlash ?? true,
    settingsKeys,
    revalidate: config.revalidate,
    sitemap: {
      cacheMaxAge: config.sitemap?.cacheMaxAge ?? DEFAULT_SITEMAP_CACHE.cacheMaxAge,
      staleWhileRevalidate:
        config.sitemap?.staleWhileRevalidate ?? DEFAULT_SITEMAP_CACHE.staleWhileRevalidate,
    },
    secret: config.secret,
    previewSecret: config.previewSecret,
    locales: config.locales,
    blocks: config.blocks,
    cacheWarmer: config.cacheWarmer,
    coreBlocks: config.coreBlocks,
    analytics: config.analytics,
    seo: config.seo,
  };
}
