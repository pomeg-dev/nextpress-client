// Client-component entry (package subpath `@pomeg-dev/nextpress-client/i18n`).
// Kept separate from the package root so importing the provider never pulls
// server-only code (node:crypto, next/server) into the browser bundle.

export {
  LocaleProvider,
  useLocaleContext,
  useLocalizeUrl,
  LocaleContext,
} from "./src/i18n/locale-provider";
export { localeTag, normalizeLocaleCode, tagsFromLanguages } from "./src/i18n/locale-tag";
export {
  parseLocaleDomains,
  localizeUrl,
  localizeLanguages,
  originForLanguage,
} from "./src/i18n/localize-url";
export type { LocaleDomains, LocalizeUrlOptions } from "./src/i18n/localize-url";
