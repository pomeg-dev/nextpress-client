// SEO module. Sitemap serving is the `sitemapProxy` handler (see handlers/);
// this module owns the `robots.ts` route helper. Both resolve their frontend URL
// from `config.frontendUrl`, falling back to the WordPress `frontend_url` setting
// (decision #1 / §6c) — no env guessing.

import type { MetadataRoute } from "next";
import type { NextpressContext } from "../config";
import type { NextpressData } from "../data";
import { createRobots } from "./robots";

export { createRobots } from "./robots";

export interface NextpressSeo {
  /**
   * The `robots.ts` route handler, bound to config. Use it as the route's
   * default export: `export default nextpress.seo.robots`. Async because it may
   * read the `frontend_url` setting (Next supports an async `robots` export).
   */
  robots: () => Promise<MetadataRoute.Robots>;
}

export function createSeoApi(
  ctx: NextpressContext,
  data: Pick<NextpressData, "getSettings">
): NextpressSeo {
  return { robots: createRobots(ctx, data.getSettings) };
}
