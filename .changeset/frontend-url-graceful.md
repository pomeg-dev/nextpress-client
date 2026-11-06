---
"@pomeg-dev/nextpress-client": patch
---

Degrade gracefully when no frontend URL resolves, instead of failing the request.
When `config.frontendUrl` is unset and the WordPress `frontend_url` setting is
empty (common on a local or staging WordPress), the package previously threw:

- **Sitemap proxy** returned a 500. It now rewrites sitemap URLs to the request's
  own origin, which is the host the sitemap is being served from.
- **`seo.robots`** threw when indexable, so `robots.txt` failed. It now serves the
  rules without the `Sitemap:` lines.
- **Catch-all page** already rendered relative canonical / `og:url` /
  `metadataBase`; it now says so.

Each case logs one `console.warn` per process naming the fix: set `frontend_url`
in WordPress. Found by the mission2025 render-parity check, whose local Docker
WordPress has no `frontend_url` set. (Consumers that set
`compiler.removeConsole` in production won't see the warning; use
`removeConsole: { exclude: ["error", "warn"] }` to keep it.)
