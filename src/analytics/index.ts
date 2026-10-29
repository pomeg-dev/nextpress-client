// Analytics module (server surface). `nextpress.analytics` carries the resolved
// config — the GTM id and the page-type resolver — so the consumer's layout can
// mount the client `GTM` component with the right id. The client pieces (the
// `GTM` component and the `trackGA4Event`/`pageview` helpers) ship from the
// `@pomeg-dev/nextpress-client/analytics` subpath instead, kept off the package
// root so neither a client import nor the optional `@next/third-parties` peer is
// dragged into the server bundle.

import type { NextpressContext } from "../config";
import { defaultGetPageType } from "./page-type";

export { defaultGetPageType } from "./page-type";

export interface NextpressAnalytics {
  /** GTM container id from `config.analytics.gtmId`, or undefined if unset. */
  gtmId?: string;
  /**
   * Resolve a page-type label from a pathname — the consumer's
   * `config.analytics.pageType` if provided, else the generic default.
   */
  getPageType: (pathname: string) => string;
}

/**
 * Build the analytics module from config. No env reads; the GTM id and the
 * optional page-type resolver arrive through `config.analytics`.
 */
export function createAnalyticsApi(ctx: NextpressContext): NextpressAnalytics {
  return {
    gtmId: ctx.analytics?.gtmId,
    getPageType: ctx.analytics?.pageType ?? defaultGetPageType,
  };
}
