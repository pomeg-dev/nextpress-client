// Client-safe handler constants. This module imports no server-only APIs
// (`next/cache`, `next/headers`, `node:crypto`), so it can be re-exported from
// the package root without dragging a server-only module into client bundles.

/** Header the revalidate endpoint reads the shared secret from. Never a query param. */
export const REVALIDATE_SECRET_HEADER = "x-nextpress-revalidate-secret";
