# Gotchas from the mission2025 pilot

Each of these cost time on the pilot. Check them before you deploy.

## Install and build

- **E401 from npm.pkg.github.com on Vercel.** `GITHUB_TOKEN` is missing on
  that environment, or it isn't a classic PAT with `read:packages`, or it isn't
  SSO-authorized for `pomeg-dev`. Test the token locally with
  `curl -H "Authorization: Bearer $T" https://npm.pkg.github.com/@pomeg-dev%2fnextpress-client`
  (200 = good).
- **Typecheck green is not build green.** Only `next build` plus `next start`
  proves the migration. The package has shipped bugs that passed tsc: a missing
  `@types/pako`, and a Next metadata 500 on pages without `og_type`.
- **Symlinked package (`make link-client`) is only for package development.**
  A symlink can produce a duplicate-`next` type error that a real install
  doesn't. Migrate against the published version.
- **React peer conflicts.** The package supports React 18.2 and 19. If
  `npm install` fails, the conflict is between the site's own deps (the pilot:
  `@react-three/drei` wants React 18). Use `legacy-peer-deps=true` in `.npmrc`
  with a comment. Don't upgrade React as part of the migration.
- **`compiler.removeConsole`** in the site's `next.config.js` strips the
  package's warnings (e.g. "frontend_url is not set") from production builds.
  To see them, test with `next dev` or a build without it.
- **Theme blocks on every page.** If `nextpress.config.ts` imports the block
  registry, every route that imports the config (layout, robots, icon) ships
  every `"use client"` theme block: mission26 went from 103 kB to 287 kB First
  Load JS. Register blocks in `nextpress.blocks.ts` only, and compare "First
  Load JS shared by all" against the baseline.
- **`moduleResolution: "node"`** in an old tsconfig used to break the `/types`
  subpath (fixed in 0.2.0). Moving to `"bundler"` is right for Next 15 anyway.

## URLs, SEO, sitemaps

- **`frontend_url` must be set in WordPress** (the `nextpress` plugin's
  `frontend_url` setting) on every real environment. Canonicals, og:url, JSON-LD, robots `Sitemap:` lines and
  sitemap `<loc>`s all come from it. If it's empty, the package falls back to
  relative canonicals and the request origin, and warns.
- **Don't set `frontend_url` on a local Docker WordPress.** WordPress uses it
  for its own server-side calls, which would then hit `localhost` inside the
  container.
- **Previews show the live domain** in sitemaps and canonicals when the
  preview reads the live WordPress. This is expected: robots is `Disallow: /`
  off production, and sitemaps send `X-Robots-Tag: noindex`.
- **A `/:path*.xml` catch-all rewrite** in `next.config.js` also rewrites
  direct hits on `/api/sitemap-proxy/*.xml`. Crawler-facing URLs are fine; just
  don't test by hitting the proxy path directly.

## Multi-language (Polylang)

- **Slugs aren't language codes.** Polylang slugs are URL prefixes, chosen for
  the URLs (don't rename them for SEO). Check each against what it would emit:
  `eu` alone is Basque, `en-intl` is invalid. Map the page language in
  `locales.tags` and the hreflang code(s) in `locales.hreflang`. Google only
  accepts ISO 639-1 plus an optional ISO 3166-1 alpha-2 country, so not
  `en-150` or `en-EU`; use `false` for a language with no valid code. Look at
  each language's Polylang *locale* too: two languages sharing `en_GB` need
  different hreflang codes.
- **Use the tag, not the slug, for formatting.** `useLocaleContext().tag` for
  `Intl.DateTimeFormat`; `locale` (the slug) only for building URLs. Links to the
  default language's home are `/`, not `/${locale}`, because the default has no
  prefix.
- **Language-scoped blocks** read `props.language` and pass it as `lang` to
  `getPosts` / `getTaxTerms`. A client component that refetches (load-more,
  filters) needs it handed down in its props.

## Styling

- **Tailwind scan.** Add the package to `content[]` (TW3) or `@source` (TW4)
  even if pages look right. See SKILL.md Phase 4.
- **Semantic classes** (`core-block`, `group-block`, `break-out`,
  `has-background`, `wp-block-button`, `content-sidebar`, …) are styled by the
  site's theme. If core blocks look wrong after the swap, check that the old
  copies didn't add classes the theme relies on. If they did, that's a package
  gap.
- **`justify-*` on columns in a render diff.** From 0.4.0, `core/columns`
  applies `data.justifyContent`, which older code silently dropped. If editors
  set it, those columns gain `justify-between` etc. That's intended, not a
  regression.

## Revalidate and preview

- **Revalidate is authenticated now.** The old route accepted unauthenticated
  GETs. The package requires the `x-nextpress-revalidate-secret` header, which
  only the updated `nextpress` WordPress plugin sends. Until that plugin is live
  on the site's WordPress, edits won't revalidate. Don't add an unauthenticated
  mode to work around it.
- **The WordPress preview button** goes to `frontend_url`, so preview on a
  Vercel preview deployment only works if WordPress points at it. Test preview
  properly after go-live, or against a WordPress whose `frontend_url` is the
  preview host.

## Process

- **Compare rendered HTML, not just screenshots.** The pilot's first parity
  check found the empty-`frontend_url` failures that a visual check missed.
- **Multi-brand sites:** check one page per brand theme, not just the default.
