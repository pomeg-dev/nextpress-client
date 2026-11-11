import type { NextpressLocalesConfig } from "../config";

/**
 * The language tag (BCP 47) for a Polylang slug: `locales.tags[slug]` if set,
 * else the slug itself. Use it for `<html lang>` and `Intl.DateTimeFormat`.
 * Slugs are URL prefixes and may not be valid codes (`eu` alone means Basque).
 */
export function localeTag(
  slug: string,
  locales?: Pick<NextpressLocalesConfig, "tags"> | null
): string {
  return locales?.tags?.[slug] ?? slug;
}

/**
 * The hreflang codes for a Polylang slug: `locales.hreflang[slug]` if set (a
 * code, several codes, or `false` for none), else its `localeTag`.
 */
export function hreflangCodes(
  slug: string,
  locales?: Pick<NextpressLocalesConfig, "tags" | "hreflang"> | null
): string[] {
  const codes = locales?.hreflang?.[slug];
  if (codes === false) return [];
  if (codes === undefined) return [localeTag(slug, locales)];
  return Array.isArray(codes) ? codes : [codes];
}
