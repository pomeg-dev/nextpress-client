import * as React from "react";

/**
 * Request-scoped memoization via React's `cache()`.
 *
 * `cache` is a React 18.3+/19 API. The package declares `react ^18.2` as a peer,
 * and consumers on 18.2 (the mission2025 pilot) have no `cache` export. It is
 * also only meaningful server-side; a data function imported into a Client
 * Component (e.g. `getPosts` for live filtering) must still load.
 *
 * We therefore resolve it at runtime: real `cache()` when present (dedupes within
 * a server request), identity otherwise (the function simply isn't memoized).
 *
 * The lookup uses a *variable* key, not `React.cache`. A static `React.cache`
 * member expression trips webpack's ESM named-export analysis under React 18.2
 * ("'cache' is not exported from 'react'"), which both errors the build and
 * corrupts the React namespace binding in that chunk. Indexing by a variable is
 * opaque to that analysis.
 */
type CacheFn = <Fn extends (...args: any[]) => any>(fn: Fn) => Fn;

const CACHE_EXPORT = "cache";
const maybeCache = (React as unknown as Record<string, unknown>)[CACHE_EXPORT];

export const cache: CacheFn =
  typeof maybeCache === "function" ? (maybeCache as CacheFn) : ((fn) => fn);
