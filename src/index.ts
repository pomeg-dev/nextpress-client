import { resolveConfig, type NextpressConfig } from "./config";
import { createData } from "./data";
import { createBlocks } from "./blocks";
import { createLocaleUrlsResolver } from "./i18n/locale-urls";
import { createAnalyticsApi, type NextpressAnalytics } from "./analytics";
import { createSeoApi, type NextpressSeo } from "./seo";
import { createPage } from "./page";

export type { NextpressConfig } from "./config";
export * from "./types";
export { NextpressFetchError } from "./data";
export type {
  GetPostsParams,
  DefaultTemplateContent,
  Menu,
  MenuItem,
  NextpressData,
} from "./data";
// Handlers ship from the `/handlers` subpath, not the root instance — they are
// server-only (`next/cache`, `next/headers`) and the root is client-importable.
// The secret header name is a plain string, safe to re-export from the root.
export { REVALIDATE_SECRET_HEADER } from "./handlers/constants";
// Preview is server-only (`node:crypto` in the token helpers). The render API
// ships from the `/preview-server` subpath and the client pieces from `/preview`
// — neither off the root instance, which must stay client-importable. Types are
// erased at build, so re-exporting them from the root is safe.
export type { PreviewApi, PreviewClaims, PreviewSurfaces } from "./preview";
export {
  BASE_SETTINGS_KEYS,
  generateSettingsKeys,
  resolveLocalizedSetting,
  localeTag,
  hreflangCodes,
  LOCALE_DOMAINS_KEY,
  LANGUAGES_KEY,
  normalizeLocaleCode,
  tagsFromLanguages,
  withLanguageTags,
  parseLocaleDomains,
  resolveLocaleDomains,
  localizeUrl,
  localizeUrlsInText,
  localizeLanguages,
  originForLanguage,
} from "./i18n";
export type { LocaleDomains, LocalizeUrlOptions } from "./i18n";
export { coreBlocks, Fallback } from "./blocks";
export { createAnalyticsApi, defaultGetPageType } from "./analytics";
export type { NextpressAnalytics } from "./analytics";
export { createSeoApi, createRobots } from "./seo";
export type { NextpressSeo } from "./seo";
export { buildMetadata } from "./page";
export type {
  NextpressPage,
  CatchAllPage,
  CatchAllPageOptions,
  CatchAllPageProps,
  CatchAllRenderArgs,
  CatchAllBeforeArgs,
  CatchAllMainArgs,
  CatchAllSidebarArgs,
  CatchAllAfterArgs,
  CatchAllWrapArgs,
} from "./page";
export type {
  NextpressAnalyticsConfig,
  NextpressCacheWarmerConfig,
  NextpressSeoConfig,
} from "./config";
export type {
  BlockRegistry,
  BlockLoader,
  BlockComponent,
  BlockComponentProps,
  NextpressBlocks,
  NextpressBlockParserProps,
} from "./blocks";
export { linkFilter, stripTrailingSlash, getBaseURL, getLastPath } from "./utils/url";
export { decompressFromUrlSafeBase64 } from "./utils/compression";
export { isHex } from "./utils/colors";
export { slugify } from "./utils/slugify";
export { validatePassword } from "./utils/validators";
export { getNavItems } from "./utils/menus";
export {
  makeRepeated,
  getAllCategoriesFromPosts,
  getRepeaterData,
  parseTemplateBlocks,
  additionalPostData,
} from "./utils/content";

/**
 * Single entry point for the package. A consumer calls this once in
 * `nextpress.config.ts` and everything hangs off the returned instance.
 *
 * ```ts
 * export const nextpress = createNextpress({ apiUrl: process.env.NEXT_PUBLIC_API_URL! });
 * // Re-export bound data functions for ergonomic imports:
 * export const { getPosts, getPostByPath, getSettings } = nextpress.data;
 * ```
 */
export function createNextpress(config: NextpressConfig) {
  const ctx = resolveConfig(config);
  const data = createData(ctx);
  const localeUrls = createLocaleUrlsResolver(ctx, data.getSettings);
  const blocks = createBlocks(ctx, localeUrls);
  const analytics = createAnalyticsApi(ctx);
  const seo = createSeoApi(ctx, data);
  const page = createPage(ctx, { data, blocks, localeUrls });

  // Note: the server-only handlers and preview API are NOT on this instance —
  // they pull `next/cache` / `next/headers` / `node:crypto`, and the instance
  // must stay importable from client components (for data functions like
  // `getPosts`). Wire them in server-only modules instead:
  //   `createHandlers(nextpress.config)`         from `.../handlers`
  //   `createPreviewServer(nextpress.config, …)` from `.../preview-server`
  // `page` is client-safe (only `next/navigation`), so it stays on the instance.
  return {
    config: ctx,
    data,
    blocks,
    analytics,
    seo,
    page,
  };
}

export type Nextpress = ReturnType<typeof createNextpress>;
