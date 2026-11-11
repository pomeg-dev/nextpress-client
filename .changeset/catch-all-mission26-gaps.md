---
"@pomeg-dev/nextpress-client": minor
---

Catch-all page: close four gaps found migrating Mission 2026.

- **`data.current_post` on main content.** The main region now stamps each top-level block with `data.current_post`, as before/after/sidebar content already was. Post-aware theme blocks (post hero, related-post carousels) read it and rendered empty without it.
- **hreflang from Polylang.** `buildMetadata` reads `post.translations` (what the nextpress plugin sends: `{ <locale>: <site-relative path> }`) and emits one alternate per locale. Before, it only read `post.hreflang`, which the plugin never sends, so multi-locale sites got no alternates. No `x-default` is added, matching the sites' previous output.
- **New `config.trailingSlash`** (default `true`, the previous behaviour). Mirror your `next.config` `trailingSlash`. With `false`, Yoast redirect targets, canonical, og:url and hreflang URLs lose their trailing slash, so the redirect no longer takes a second 308 hop and canonicals point at the URL that actually serves.
- **New `wrapContent` slot** on `createCatchAllPage`: wraps the whole rendered body (e.g. a password gate on `post.password`) while keeping the package layout. Before, the only option was `renderContent`, which takes over the full layout.
