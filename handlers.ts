// Server-only handler entry (package subpath `@pomeg-dev/nextpress-client/handlers`).
// Kept separate from the package root so `createNextpress` — and any client
// component that imports a data function from the returned instance (e.g.
// `getPosts`) — never pulls `next/cache` / `next/headers` into a client bundle.
// Next rejects those APIs anywhere in a client module graph, even behind a
// dynamic import(), so handlers cannot live on the root instance. Route files,
// where handlers are wired, are always server-only, so this subpath is their home.
//
// Usage (consumer route file is one line past the bound `handlers` object):
//
// ```ts
// // src/nextpress.handlers.ts — server-only; never imported by a client component
// import { createHandlers } from "@pomeg-dev/nextpress-client/handlers";
// import { nextpress } from "@/nextpress.config";
// export const handlers = createHandlers(nextpress.config);
//
// // src/app/api/revalidate/route.ts
// import { handlers } from "@/nextpress.handlers";
// export const { GET } = handlers.revalidate();
// ```

export { createHandlers } from "./src/handlers";
export type { NextpressHandlers, BlocksSchemaOptions } from "./src/handlers";
export { REVALIDATE_SECRET_HEADER } from "./src/handlers/constants";
export {
  createRevalidateHandler,
  createSitemapProxyHandler,
  createDraftHandler,
  createVideoProxyHandler,
  createFileProxyHandler,
  createBlocksSchemaHandler,
  createPreviewHealthHandler,
} from "./src/handlers";
