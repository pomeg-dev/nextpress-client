---
"@pomeg-dev/nextpress-client": minor
---

Initial pilot release. Amalgamates the three existing Nextpress frontends
(nextpress-boiler, mission2025, mission26) into one package so fixes land once.

Everything hangs off a single `createNextpress(config)` entry point; the package
never reads `process.env` and ships no CSS. Modules:

- **data** — WordPress data layer (posts, menus, settings, theme, user-flow, forms, taxonomies) as config-bound factories; outages no longer cache as 404s.
- **handlers** — one-line route factories: `revalidate` (header-secret auth), `sitemapProxy`, `draft`, `videoProxy`, `fileProxy`, `blocksSchema`, `previewHealth`.
- **preview** — stateless HMAC token API (no fallback secret), `PreviewWrapper`, the full-page `PreviewCanvas` + `renderPreviewBlocks` RSC render, and the `BlockPreviewPage` route.
- **i18n** — config-driven settings-key generation, `resolveLocalizedSetting`, and `LocaleProvider` (Polylang, `next-intl`).
- **blocks** — registry-based parser (no `fs`/`process.cwd()`), generic overridable core blocks, `warm()`, and `bin/gen-registry.ts`.
- **analytics** — `trackGA4Event`/`pageview` (no console noise), a config-driven `GTM` component, and configurable `getPageType`.
- **seo** — `robots` helper (canonical AI-bot policy as a default; indexability, disallows and sitemaps via config).
- **utils** — `url` (`linkFilter`), `compression`, `colors`, `slugify`, `validators`, `menus`, and content/template helpers.

Pre-1.0: the config surface may still shift as further consumers (Altea,
mission-intl) onboard — breaking changes may arrive in a minor until 1.0.
