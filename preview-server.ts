// Server-only preview entry (package subpath `@pomeg-dev/nextpress-client/preview-server`).
//
// The token API (`node:crypto`) and the render surfaces are server-only and must
// never reach the browser bundle. They are kept OFF the root `createNextpress`
// instance — the root is imported by client components for data functions like
// `getPosts`, and Next pulls everything reachable from a client module into the
// client bundle (`node:crypto` then fails to resolve). The client preview pieces
// (`PreviewCanvas`, placeholders, `PreviewWrapper`) ship from `./preview` instead.
//
// Usage (consumer, server-only):
//
// ```ts
// // src/nextpress.preview.ts — never imported by a client component
// import { createPreviewServer } from "@pomeg-dev/nextpress-client/preview-server";
// import { nextpress } from "@/nextpress.config";
// export const preview = createPreviewServer(nextpress.config, nextpress.blocks.BlockParser);
//
// // src/app/block-preview/page.tsx
// import { preview } from "@/nextpress.preview";
// export default preview.BlockPreviewPage;
// ```

import type { NextpressContext } from "./src/config";
import { createPreviewApi } from "./src/preview/token";
import { createPreviewSurfaces } from "./src/preview/surfaces";
import type { PreviewApi, PreviewSurfaces } from "./src/preview";

/** The merged-registry block parser (`nextpress.blocks.BlockParser`). */
type BlockParser = Parameters<typeof createPreviewSurfaces>[1];

/**
 * Build the full server-side preview API — the token helpers
 * (`isAuthorized`/`verifyToken`) plus the render surfaces
 * (`renderPreviewBlocks`/`BlockPreviewPage`) — bound to the resolved config and
 * the consumer's merged block registry. Same shape the old `nextpress.preview`
 * carried, now sourced from this server-only subpath.
 */
export function createPreviewServer(
  ctx: NextpressContext,
  BlockParser: BlockParser
): PreviewApi & PreviewSurfaces {
  const api = createPreviewApi(ctx);
  const surfaces = createPreviewSurfaces(api, BlockParser);
  return { ...api, ...surfaces };
}

export { createPreviewApi, PREVIEW_FEATURE_VERSION } from "./src/preview/token";
export { createPreviewSurfaces } from "./src/preview/surfaces";
export type { PreviewApi, PreviewClaims, PreviewSurfaces } from "./src/preview";
