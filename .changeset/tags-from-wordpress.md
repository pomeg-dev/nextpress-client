---
"@pomeg-dev/nextpress-client": minor
---

Optional language codes from WordPress: `locales.tagsFromWordPress: true` fills in `tags` (and so hreflang and `<html lang>`) for slugs without an explicit entry, from each Polylang language's locale in the WordPress `languages` setting (`en_IE` → `en-IE`).

- Explicit `locales.hreflang` and `locales.tags` still win. Codes that aren't a language or language-region code are ignored.
- The setting is fetched in the existing per-request settings call, and only when the flag is on.
- `LocaleProvider` takes an optional `languages` prop for the client side.
- New helpers: `normalizeLocaleCode`, `tagsFromLanguages`, `withLanguageTags`, and `LANGUAGES_KEY`.
- Off by default, so existing output is unchanged.
- README: the domain map needs `locales` set, even on a single-language site.
