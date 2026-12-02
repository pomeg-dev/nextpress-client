import type { NextpressConfig } from "../config";

/**
 * Base settings keys every Nextpress site fetches and may cache-tag. This is the
 * canonical superset across the three sources (boilerplate ⊇ 2025 ⊇ 2026); all
 * are generic WordPress/Nextpress settings, nothing brand-specific.
 */
export const BASE_SETTINGS_KEYS = [
  "enable_custom_cookie_manager",
  "google_tag_manager_enabled",
  "google_tag_manager_id",
  "head_scripts",
  "body_opening",
  "body_closing",
  "page_for_posts_slug",
  "frontend_url",
  "before_content",
  "after_content",
  "page_404",
  "blogname",
  "favicon",
  "blocks_theme",
  "blog_public",
] as const;

/** WordPress setting holding the per-locale domain map (see `locales.domains`). */
export const LOCALE_DOMAINS_KEY = "locale_domains";

/** WordPress setting listing the Polylang languages (see `locales.tagsFromWordPress`). */
export const LANGUAGES_KEY = "languages";

/** Base keys that have per-locale variants (`before_content_<locale>`, …). */
const LOCALIZED_BASE_KEYS = ["before_content", "after_content"] as const;

/**
 * Generate the full settings-key list for a site: the base keys, plus a
 * per-locale variant of each localized key for every configured locale, plus
 * any consumer extras. Replaces the hardcoded per-project lists (design rule 9 —
 * never hardcode a locale list).
 *
 * A single-language site (no `config.locales`) gets just the base keys.
 */
export function generateSettingsKeys(config: NextpressConfig): string[] {
  const keys: string[] = [...BASE_SETTINGS_KEYS];

  const available = config.locales?.available ?? [];
  for (const locale of available) {
    for (const base of LOCALIZED_BASE_KEYS) {
      keys.push(`${base}_${locale}`);
    }
  }
  // The per-locale domain map, so saving it in WordPress revalidates.
  if (config.locales) keys.push(LOCALE_DOMAINS_KEY);
  // Polylang languages, for `locales.tagsFromWordPress`.
  if (config.locales?.tagsFromWordPress) keys.push(LANGUAGES_KEY);

  keys.push(...(config.settings?.extraKeys ?? []));

  // Array.from (not [...set]) so the shipped source type-checks under a consumer
  // tsconfig targeting es5 without `downlevelIteration`.
  return Array.from(new Set(keys));
}

/**
 * Resolve a per-locale setting with a fall back to the unsuffixed base key.
 *
 * WordPress stores the default locale under the base key (`before_content`) and
 * other locales under `before_content_<locale>`. For the default locale (or when
 * no locale is given) the base key is used directly.
 */
export function resolveLocalizedSetting<T = unknown>(
  settings: Record<string, T> | null | undefined,
  baseKey: string,
  lang?: string,
  defaultLocale?: string
): T | undefined {
  if (!settings) return undefined;
  if (lang && lang !== defaultLocale) {
    const localized = settings[`${baseKey}_${lang}`];
    if (localized !== undefined && localized !== null) return localized;
  }
  return settings[baseKey];
}
