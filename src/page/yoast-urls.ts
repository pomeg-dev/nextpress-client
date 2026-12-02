// Pure URL rewrites applied to a post's Yoast data by the catch-all page.
// Kept out of catch-all.tsx (which pulls `next/navigation`) so they can be unit
// tested in isolation.

import { stripTrailingSlash } from "../utils/url";

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * The absolute URL to permanently redirect to for a Yoast redirect `target`.
 * Matches the site's `trailingSlash`, or Next adds a second (308) hop. A
 * relative target is resolved against `frontendUrl`.
 */
export function buildYoastRedirectUrl(
  target: string,
  frontendUrl: string,
  trailingSlash: boolean
): string {
  const redirectUrl = !trailingSlash
    ? stripTrailingSlash(target)
    : target.endsWith("/")
      ? target
      : target + "/";
  return target.includes("http") ? redirectUrl : `${frontendUrl}/${redirectUrl}`;
}

/** Rewrite JSON-LD schema URLs from the WP host to the frontend host. */
export function rewriteSchemaUrls(schema: any, apiUrl: string, frontendUrl: string): any {
  if (!apiUrl) return schema;
  return JSON.parse(
    JSON.stringify(schema).replace(new RegExp(escapeRegExp(apiUrl), "g"), frontendUrl)
  );
}
