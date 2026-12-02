// Server-safe i18n exports. The LocaleProvider client component is exported
// from the `@pomeg-dev/nextpress-client/i18n` subpath instead.

export {
  BASE_SETTINGS_KEYS,
  LOCALE_DOMAINS_KEY,
  LANGUAGES_KEY,
  generateSettingsKeys,
  resolveLocalizedSetting,
} from "./settings-keys";
export {
  localeTag,
  hreflangCodes,
  normalizeLocaleCode,
  tagsFromLanguages,
  withLanguageTags,
} from "./locale-tag";
export {
  parseLocaleDomains,
  resolveLocaleDomains,
  localizeUrl,
  localizeUrlsInText,
  localizeLanguages,
  originForLanguage,
} from "./localize-url";
export type { LocaleDomains, LocalizeUrlOptions } from "./localize-url";
