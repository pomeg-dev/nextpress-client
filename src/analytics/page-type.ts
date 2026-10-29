/**
 * Resolve a page-type label from a pathname, for analytics dimensions.
 *
 * This is the **generic** default: `/` → `"home"`, otherwise the first path
 * segment (or `"other"`). The boilerplate's version hardcoded Mission routes
 * (`/contact` → `"contact"`, `/news/` → `"article"`) — those are client-specific
 * and belong in `config.analytics.pageType`, which overrides this (design rule
 * 6: no project values baked into the package).
 */
export function defaultGetPageType(pathname: string): string {
  const p = pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  if (p === "/") return "home";
  return p.split("/").filter(Boolean)[0] || "other";
}
