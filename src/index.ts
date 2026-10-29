import { resolveConfig, type NextpressConfig } from "./config";
import { createData } from "./data";
import { createHandlers } from "./handlers";
import { createBlocks } from "./blocks";
import { createAnalyticsApi, type NextpressAnalytics } from "./analytics";
import { createSeoApi, type NextpressSeo } from "./seo";
import {
  createPreviewApi,
  createPreviewSurfaces,
  type PreviewApi,
  type PreviewSurfaces,
} from "./preview";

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
export { REVALIDATE_SECRET_HEADER } from "./handlers";
export type { NextpressHandlers } from "./handlers";
export { PREVIEW_FEATURE_VERSION } from "./preview";
export type { PreviewApi, PreviewClaims, PreviewSurfaces } from "./preview";
export {
  BASE_SETTINGS_KEYS,
  generateSettingsKeys,
  resolveLocalizedSetting,
} from "./i18n";
export { coreBlocks, Fallback } from "./blocks";
export { createAnalyticsApi, defaultGetPageType } from "./analytics";
export type { NextpressAnalytics } from "./analytics";
export { createSeoApi, createRobots } from "./seo";
export type { NextpressSeo } from "./seo";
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
  const handlers = createHandlers(ctx);
  const blocks = createBlocks(ctx);
  const analytics = createAnalyticsApi(ctx);
  const seo = createSeoApi(ctx);

  // Preview is built lazily: `createPreviewApi` throws when `previewSecret` is
  // missing, so a consumer that never uses preview is not forced to configure it.
  // The render surfaces bind to the merged-registry BlockParser so the consumer's
  // preview routes stay pure wiring.
  let preview: (PreviewApi & PreviewSurfaces) | undefined;

  return {
    config: ctx,
    data,
    handlers,
    blocks,
    analytics,
    seo,
    get preview(): PreviewApi & PreviewSurfaces {
      if (!preview) {
        const api = createPreviewApi(ctx);
        const surfaces = createPreviewSurfaces(api, blocks.BlockParser);
        preview = { ...api, ...surfaces };
      }
      return preview;
    },
  };
}

export type Nextpress = ReturnType<typeof createNextpress>;
