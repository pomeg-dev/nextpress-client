---
"@pomeg-dev/nextpress-client": minor
---

Multi-language (Polylang) support in the catch-all page, metadata and `LocaleProvider`, found reviewing Mission 2026's international work.

- **Per-language before/after content.** The catch-all page now uses `before_content_<lang>` / `after_content_<lang>` for the page's `post.language`, falling back to the unsuffixed settings. It only read the unsuffixed ones, so every language got the default language's header and footer content.
- **`language` reaches every block.** The page passes `post.language` (else `config.locales.default`) to every region's `BlockParser`, and the region slots (`renderBefore`, `renderMain`, `renderSidebar`, `renderAfter`, `renderContent`) receive it as `language`. Before, every block got the default language, so language-scoped queries returned default-language posts.
- **New `config.locales.tags` and `config.locales.hreflang`.** Polylang slugs are URL prefixes, often not language codes: `eu` alone means Basque, `en-intl` is invalid. `tags` gives each slug its page language (`<html lang>`, date formatting). `hreflang` gives its hreflang code(s) where they differ: a code, several codes, or `false` to leave it out. Google accepts only ISO 639-1 plus an optional ISO 3166-1 alpha-2 country, so `en-150` and `en-EU` are ignored. The default language's URL is now also emitted as `x-default`. New `localeTag()` and `hreflangCodes()` exports.
- **`LocaleProvider` follows the URL even without a messages file** for that language. Before, it stayed on the default locale unless `messages` had the language, breaking locale-aware links and date formatting on sites with one translation file. Only the messages fall back now. The context adds `tag` (the language tag), which also sets `<html lang>` and next-intl's locale. Pass `locales` (with `available`) to the provider; a site that passed `available: Object.keys(messages)` keeps its old behaviour.
- **`core/columns` reads `data.justifyContent`** (`left`, `center`, `right`, `space-between` → `justify-*`), for sites that add a horizontal-justify control in the editor.
