---
"@pomeg-dev/nextpress-client": minor
---

Optional per-locale domains: serve a Polylang language from its own origin (`https://example.ie/…`) instead of a prefix on the default one.

- The map comes from the WordPress `locale_domains` setting (nextpress plugin, per subsite) or `config.locales.domains`, which wins. With no map, every output is unchanged.
- Canonical, og:url, `metadataBase`, hreflang, Yoast redirects, the JSON-LD schema, core paragraph/button/fallback links, the sitemap proxy and `robots.txt` follow the map.
- New helpers: `localizeUrl`, `localizeUrlsInText`, `localizeLanguages`, `originForLanguage`, `parseLocaleDomains`, `resolveLocaleDomains`, and `LOCALE_DOMAINS_KEY`.
- `linkFilter` takes an optional third `options` argument.
- `LocaleProvider` takes optional `domains`, `defaultOrigin` and `initialLocale` props and exposes `useLocalizeUrl()`.
- Routing stays in the consumer's `next.config`. See "Serving a language from its own domain" in the README.
