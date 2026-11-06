import type { NextpressContext } from "../config";
import type { NextpressData } from "../data";
import { createRevalidateHandler } from "./revalidate";
import { createSitemapProxyHandler } from "./sitemap-proxy";
import { createDraftHandler } from "./draft";
import { createVideoProxyHandler } from "./video-proxy";
import { createFileProxyHandler } from "./file-proxy";
import { createBlocksSchemaHandler, type BlocksSchemaOptions } from "./blocks-schema";
import { createPreviewHealthHandler } from "../preview/health";

export { REVALIDATE_SECRET_HEADER } from "./constants";
export type { BlocksSchemaOptions } from "./blocks-schema";
export {
  createRevalidateHandler,
  createSitemapProxyHandler,
  createDraftHandler,
  createVideoProxyHandler,
  createFileProxyHandler,
  createBlocksSchemaHandler,
  createPreviewHealthHandler,
};

/**
 * Handler factories bound to the resolved config context. Each returns a route
 * handler object (`{ GET }`, `{ GET, HEAD }`) so a consumer's route file is one
 * line, e.g.:
 *
 * ```ts
 * import { handlers } from "@/nextpress.handlers";
 * export const { GET } = handlers.revalidate();
 * ```
 *
 * This module is server-only (it imports `next/cache`, `next/headers` and
 * `node:crypto`). It ships from the package subpath
 * `@pomeg-dev/nextpress-client/handlers`, deliberately NOT off the root
 * `createNextpress` instance: the root instance is imported by client components
 * (for data functions like `getPosts`), and Next rejects `next/cache` /
 * `next/headers` anywhere in a client module graph — even behind a dynamic
 * `import()`. Route files, where handlers are wired, are always server-only, so
 * the subpath is their correct home.
 *
 * Instantiation is lazy: a handler only validates its required config (secret,
 * frontendUrl) when the consumer actually wires it.
 *
 * Pass the data layer (`createHandlers(nextpress.config, nextpress.data)`) so the
 * sitemap proxy can read the `frontend_url` WordPress setting when
 * `config.frontendUrl` isn't set (§6c). Omit it and `config.frontendUrl` is
 * required for the sitemap proxy.
 */
export function createHandlers(
  ctx: NextpressContext,
  data?: Pick<NextpressData, "getSettings">
) {
  return {
    revalidate: () => createRevalidateHandler(ctx),
    sitemapProxy: () => createSitemapProxyHandler(ctx, data?.getSettings),
    draft: () => createDraftHandler(ctx),
    videoProxy: () => createVideoProxyHandler(ctx),
    fileProxy: () => createFileProxyHandler(ctx),
    blocksSchema: (options: BlocksSchemaOptions) => createBlocksSchemaHandler(ctx, options),
    previewHealth: () => createPreviewHealthHandler(ctx),
  };
}

export type NextpressHandlers = ReturnType<typeof createHandlers>;
