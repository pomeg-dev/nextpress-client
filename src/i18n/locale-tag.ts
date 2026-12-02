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

/**
 * Normalise a WordPress/Polylang locale (`en_GB`, `en-gb`, `de_DE_formal`) to
 * a code Google accepts for hreflang: an ISO 639-1 language with an optional
 * ISO 3166-1 alpha-2 region (`en-GB`). Anything else returns `null`.
 */
export function normalizeLocaleCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const [language, region] = raw.trim().replace(/_/g, "-").split("-");
  if (!/^[a-z]{2}$/i.test(language ?? "")) return null;
  if (region === undefined) return language.toLowerCase();
  if (!/^[a-z]{2}$/i.test(region)) return null;
  return `${language.toLowerCase()}-${region.toUpperCase()}`;
}

/**
 * Language tags from the WordPress `languages` setting (Polylang, as the
 * nextpress plugin sends it: `{ <slug>: { locale, … } }`). Entries whose locale
 * doesn't normalise are left out, so those slugs keep their fallback.
 */
export function tagsFromLanguages(languages: unknown): Record<string, string> {
  const tags: Record<string, string> = {};
  if (!languages || typeof languages !== "object" || Array.isArray(languages)) return tags;
  for (const [slug, lang] of Object.entries(languages as Record<string, any>)) {
    const code = normalizeLocaleCode(lang?.locale);
    if (code) tags[slug] = code;
  }
  return tags;
}

/**
 * `locales` with WordPress-derived tags filled in under the explicit ones
 * (`locales.tags` and `locales.hreflang` still win). Returns `locales` itself
 * when there is nothing to add.
 */
export function withLanguageTags<T extends Pick<NextpressLocalesConfig, "tags">>(
  locales: T,
  languageTags: Record<string, string> | null | undefined
): T {
  if (!languageTags || Object.keys(languageTags).length === 0) return locales;
  return { ...locales, tags: { ...languageTags, ...locales.tags } };
}
