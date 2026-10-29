// SEO module. Sitemap serving is the `sitemapProxy` handler (see handlers/);
// this module owns the `robots.ts` route helper. Both pull their frontend URL
// from `config.frontendUrl` — no env guessing (design rule 3, decision #1).

import type { MetadataRoute } from "next";
import type { NextpressContext } from "../config";
import { createRobots } from "./robots";

export { createRobots } from "./robots";

export interface NextpressSeo {
  /**
   * The `robots.ts` route handler, bound to config. Use it as the route's
   * default export: `export default nextpress.seo.robots`.
   */
  robots: () => MetadataRoute.Robots;
}

export function createSeoApi(ctx: NextpressContext): NextpressSeo {
  return { robots: createRobots(ctx) };
}
