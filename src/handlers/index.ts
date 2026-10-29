import type { NextpressContext } from "../config";
import { createRevalidateHandler } from "./revalidate";
import { createSitemapProxyHandler } from "./sitemap-proxy";
import { createDraftHandler } from "./draft";
import { createVideoProxyHandler } from "./video-proxy";
import { createFileProxyHandler } from "./file-proxy";
import { createBlocksSchemaHandler, type BlocksSchemaOptions } from "./blocks-schema";
import { createPreviewHealthHandler } from "../preview/health";

export { REVALIDATE_SECRET_HEADER } from "./revalidate";
export type { BlocksSchemaOptions } from "./blocks-schema";

/**
 * Handler factories bound to the resolved config context. Each returns a route
 * handler object (`{ GET }`, `{ GET, HEAD }`) so a consumer's route file is one
 * line, e.g.:
 *
 * ```ts
 * import { nextpress } from "@/nextpress.config";
 * export const { GET } = nextpress.handlers.revalidate();
 * ```
 *
 * Instantiation is lazy: a handler only validates its required config (secret,
 * frontendUrl) when the consumer actually wires it.
 */
export function createHandlers(ctx: NextpressContext) {
  return {
    revalidate: () => createRevalidateHandler(ctx),
    sitemapProxy: () => createSitemapProxyHandler(ctx),
    draft: () => createDraftHandler(ctx),
    videoProxy: () => createVideoProxyHandler(ctx),
    fileProxy: () => createFileProxyHandler(ctx),
    blocksSchema: (options: BlocksSchemaOptions) => createBlocksSchemaHandler(ctx, options),
    previewHealth: () => createPreviewHealthHandler(ctx),
  };
}

export type NextpressHandlers = ReturnType<typeof createHandlers>;
