---
"@pomeg-dev/nextpress-client": minor
---

Source the frontend URL from the WordPress `frontend_url` setting, so consumers
no longer need a dedicated `NEXT_PUBLIC_FRONTEND_URL` env var.

`config.frontendUrl` is now an optional override; when it's unset the package
resolves the public site URL from the `frontend_url` setting (the single source
of truth a client can edit without a redeploy — Vercel never surfaces the
canonical custom domain). A shared `resolveFrontendUrl(config, getSettings?)`
helper does this at request time (the settings fetch is cached).

- `createRobots` is now **async** (it may read the setting) — `robots.ts` keeps
  its one-line `export default nextpress.seo.robots`, and Next supports an async
  `robots` default export.
- `createSitemapProxyHandler` resolves the frontend URL per request instead of at
  factory time.
- The data layer is threaded in: `createSeoApi(ctx, data)` (internal) and
  `createHandlers(ctx, data?)`. Wire the sitemap fallback with
  `createHandlers(nextpress.config, nextpress.data)`; without `data`,
  `config.frontendUrl` is still required for the sitemap proxy.
- The page factory's canonical/OG rewrites already used the resolved URL; it now
  strips a trailing slash on the settings value so canonicals don't become
  `host//path`.
