import type { NextpressLocalesConfig } from "../config";

/**
 * The language tag (BCP 47) for a Polylang slug: `locales.tags[slug]` if set,
 * else the slug itself. Use it wherever a real language code is needed:
 * hreflang, `<html lang>`, `Intl.DateTimeFormat`. Slugs are URL prefixes and
 * may not be valid codes (`eu` alone means Basque).
 */
export function localeTag(
  slug: string,
  locales?: Pick<NextpressLocalesConfig, "tags"> | null
): string {
  return locales?.tags?.[slug] ?? slug;
}
