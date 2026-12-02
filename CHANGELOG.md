# @pomeg-dev/nextpress-client

## 0.9.0

### Minor Changes

- 8f9db7a: Optional language codes from WordPress: `locales.tagsFromWordPress: true` fills in `tags` (and so hreflang and `<html lang>`) for slugs without an explicit entry, from each Polylang language's locale in the WordPress `languages` setting (`en_IE` → `en-IE`).
  
  - Explicit `locales.hreflang` and `locales.tags` still win. Codes that aren't a language or language-region code are ignored.
  - The setting is fetched in the existing per-request settings call, and only when the flag is on.
  - `LocaleProvider` takes an optional `languages` prop for the client side.
  - New helpers: `normalizeLocaleCode`, `tagsFromLanguages`, `withLanguageTags`, and `LANGUAGES_KEY`.
  - Off by default, so existing output is unchanged.
  - README: the domain map needs `locales` set, even on a single-language site.

## 0.8.0

### Minor Changes

- cccc286: Optional per-locale domains: serve a Polylang language from its own origin (`https://example.ie/…`) instead of a prefix on the default one.
  
  - The map comes from the WordPress `locale_domains` setting (nextpress plugin, per subsite) or `config.locales.domains`, which wins. With no map, every output is unchanged.
  - Canonical, og:url, `metadataBase`, hreflang, Yoast redirects, the JSON-LD schema, core paragraph/button/fallback links, the sitemap proxy and `robots.txt` follow the map.
  - New helpers: `localizeUrl`, `localizeUrlsInText`, `localizeLanguages`, `originForLanguage`, `parseLocaleDomains`, `resolveLocaleDomains`, and `LOCALE_DOMAINS_KEY`.
  - `linkFilter` takes an optional third `options` argument.
  - `LocaleProvider` takes optional `domains`, `defaultOrigin` and `initialLocale` props and exposes `useLocalizeUrl()`.
  - Routing stays in the consumer's `next.config`. See "Serving a language from its own domain" in the README.

## 0.7.0

### Minor Changes

- 16104cd: Catch-all page:
  
  - An empty `template.sidebar_content` (`[]`) no longer counts as a sidebar, so posts stop rendering an empty `<aside>` and a narrowed `<main>`.
  - New opt-in `templateBeforeInMain` renders the template's own before-content (post hero/h1) first inside `<main>`; the settings header and site-wide blocks stay outside. `renderMain` and `renderContent` now receive `leadContent` (always `[]` unless the option is on). Planned to become the default in the next major.
  - `generateStaticParams` now reads `full_path` from `getPosts({ slug_only: true })` (falling back to `slug.full_path`), so pages are actually prerendered.

## 0.6.1

### Patch Changes

- 144bafa: Page preview: wrap the rendered blocks in `<main id="main" class="no-sidebar">`, matching the live catch-all page, so base styles scoped to `main` apply in the editor preview.

## 0.6.0

### Minor Changes

- 251c564: `core/image` takes its intrinsic size from `naturalWidth`/`naturalHeight` in the block data (added by the nextpress plugin) so the reserved space matches the photo's real ratio and layout shift drops. A resized image (block `width` with no `height`) now gets a height scaled to its width, which fixes Next's "width or height modified, but not the other" warning. Without the plugin data it keeps the 800×600 default, so older plugin versions behave as before apart from the warning fix.

## 0.5.0

### Minor Changes

- 99e1bb5: `core/image` can derive `sizes` from the block's alignment. Set `coreBlocks.imageSizes` (`full`, `wide`, `content`) in `createNextpress` config; a block's own `width` (px) caps the `content` value. Alignments with no entry keep the previous `sizes` string, so existing sites are unchanged until they opt in.

## 0.4.3

### Patch Changes

- fe54fad: `handlers.blocksSchema` resolves `{ "$ref": "name" }` field entries from `<themesDir>/<theme>/_partials/<name>.json` again (dropped in the original extraction). Ref names containing path separators are rejected.

## 0.4.2

### Patch Changes

- 15fcc1b: `<main>` now has ID set.

## 0.4.1

### Patch Changes

- ded95fe: `buildMetadata` now sets `noindex, nofollow` when WordPress sends `blog_public` as boolean `false` or `"false"`, not only `"0"`/`0`. A missing `blog_public` still falls back to the Yoast robots value.

## 0.4.0

### Minor Changes

- 62c8011: Multi-language (Polylang) support in the catch-all page, metadata and `LocaleProvider`, found reviewing Mission 2026's international work.
  
  - **Per-language before/after content.** The catch-all page now uses `before_content_<lang>` / `after_content_<lang>` for the page's `post.language`, falling back to the unsuffixed settings. It only read the unsuffixed ones, so every language got the default language's header and footer content.
  - **`language` reaches every block.** The page passes `post.language` (else `config.locales.default`) to every region's `BlockParser`, and the region slots (`renderBefore`, `renderMain`, `renderSidebar`, `renderAfter`, `renderContent`) receive it as `language`. Before, every block got the default language, so language-scoped queries returned default-language posts.
  - **New `config.locales.tags` and `config.locales.hreflang`.** Polylang slugs are URL prefixes, often not language codes: `eu` alone means Basque, `en-intl` is invalid. `tags` gives each slug its page language (`<html lang>`, date formatting). `hreflang` gives its hreflang code(s) where they differ: a code, several codes, or `false` to leave it out. Google accepts only ISO 639-1 plus an optional ISO 3166-1 alpha-2 country, so `en-150` and `en-EU` are ignored. The default language's URL is now also emitted as `x-default`. New `localeTag()` and `hreflangCodes()` exports.
  - **`LocaleProvider` follows the URL even without a messages file** for that language. Before, it stayed on the default locale unless `messages` had the language, breaking locale-aware links and date formatting on sites with one translation file. Only the messages fall back now. The context adds `tag` (the language tag), which also sets `<html lang>` and next-intl's locale. Pass `locales` (with `available`) to the provider; a site that passed `available: Object.keys(messages)` keeps its old behaviour.
  - **`core/columns` reads `data.justifyContent`** (`left`, `center`, `right`, `space-between` → `justify-*`), for sites that add a horizontal-justify control in the editor. **This can change rendered pages:** where editors already set the attribute, earlier versions dropped it and 0.4.0 applies it. On Mission 2026 the home page gained `justify-between` on one columns block in three languages. Expect it in a before/after diff; it's a fix.

## 0.3.0

### Minor Changes

- 91d4c08: New `nextpress.blocks.register(registry)` keeps `"use client"` theme blocks off pages that don't render them. Next attaches a client block to every route whose server code reaches the registry. Passed to `createNextpress({ blocks })`, the registry is reached through `nextpress.config.ts`, which the root layout, `robots.ts` and `icon.tsx` all import, so every client block and its dependencies landed in a chunk every page loads. On Mission 2026 that raised First Load JS from 103 kB to 287 kB; with this change it measures 108 kB.
  
  `config.blocks` still works but is deprecated. To migrate:
  
  1. Create `src/nextpress.blocks.ts`:
     ```ts
     import { nextpress } from "@/nextpress.config";
     import { blocks } from "./blocks.registry.generated";
     export const { BlockParser, BlockRenderer } = nextpress.blocks.register({
       ...blocks,
       // hand-written core-block overrides go here
     });
     ```
  2. Remove `blocks` (and the registry import) from `createNextpress` in `nextpress.config.ts`, along with any `BlockParser` re-export there.
  3. Import `@/nextpress.blocks` from every module that renders blocks: `import "@/nextpress.blocks"` in `app/[[...slug]]/page.tsx`; `BlockParser` from it in `not-found.tsx` and in `nextpress.preview.ts` (`createPreviewServer(nextpress.config, BlockParser)`).
  4. If you call `nextpress.blocks.warm()` in the layout, move it to module scope in `nextpress.blocks.ts`, after `register`: it now warms the registry active when it's called. Don't keep any route to it from the layout, not even `import("@/nextpress.blocks")`: that puts the registry back in the layout's graph and undoes the fix.
  
  A route that renders a theme block with no site registry registered now logs a warning instead of silently falling back.

## 0.2.0

### Minor Changes

- f55d96b: Catch-all page: close four gaps found migrating Mission 2026.
  
  - **`data.current_post` on main content.** The main region now stamps each top-level block with `data.current_post`, as before/after/sidebar content already was. Post-aware theme blocks (post hero, related-post carousels) read it and rendered empty without it.
  - **hreflang from Polylang.** `buildMetadata` reads `post.translations` (what the nextpress plugin sends: `{ <locale>: <site-relative path> }`) and emits one alternate per locale. Before, it only read `post.hreflang`, which the plugin never sends, so multi-locale sites got no alternates. No `x-default` is added, matching the sites' previous output.
  - **New `config.trailingSlash`** (default `true`, the previous behaviour). Mirror your `next.config` `trailingSlash`. With `false`, Yoast redirect targets, canonical, og:url and hreflang URLs lose their trailing slash, so the redirect no longer takes a second 308 hop and canonicals point at the URL that actually serves.
  - **New `wrapContent` slot** on `createCatchAllPage`: wraps the whole rendered body (e.g. a password gate on `post.password`) while keeping the package layout. Before, the only option was `renderContent`, which takes over the full layout.
- 1876809: New `config.coreBlocks` for the two core-block spacing values that differ by site: `columnGap` (the `core/columns` gap when the block sets none, default `"2rem"`) and `groupInnerClassName` (the inner container of a `core/group` with a background, default `"container py-8"`). The defaults are the old hardcoded values, which came from the boilerplate and match Mission 2025. Mission 2026 uses `"4rem"` and `"container py-4"`. Before, a site with different spacing had to fork the core block to change one constant.

### Patch Changes

- f44616a: The `/types` and `/config` subpaths now resolve under TypeScript `moduleResolution: "node"`. They existed only in the `exports` map, which `"node"` ignores, so a consumer on that setting got "Cannot find module" from tsc while the build still worked. Both are now real files at the package root, like the other subpaths. (`"bundler"` is still the right setting for Next 15.)
- 7a6b223: Keep server-component theme blocks out of the browser bundle. `gen-registry` now wraps the registry in a `typeof window === "undefined"` guard, which Next replaces at build time, so the client build gets an empty registry. Before, any `"use client"` component that imported `nextpress.config` (to call `getPosts` from the browser) also compiled every server-component theme block into the client graph. Hand-written core-block overrides in `nextpress.config.ts` need the same guard where the `import()` is written (see README, "Block registry"). As a consequence, `nextpress.blocks.registry` is `{}` in client components.
  
  This does not move `"use client"` theme blocks, so it doesn't change Mission 2026's First Load JS or where its blocks land. Next attaches them to every server entry that reaches the registry, and because `nextpress.config.ts` imports the registry, that includes the root layout. A follow-up release moves the registry out of `nextpress.config.ts`.

## 0.1.3

### Patch Changes

- e4952b8: Don't 500 a page whose Yoast data has no `og_type`. `buildMetadata` always set
  `openGraph.type`, and Next throws `Invalid OpenGraph type: undefined` when the
  key is present but empty, so the page failed in production. The key is now
  omitted when Yoast doesn't send one. Found by the new playground render canary.
- 4f46f9f: Ship `@types/pako` as a dependency. The package ships TypeScript source, and
  `src/utils/compression.ts` imports `pako`, so a consumer's `next build`
  type-check needs its types. They were a devDependency, so a consumer that
  didn't happen to install `@types/pako` itself failed to build with
  `Could not find a declaration file for module 'pako'`. Found by the playground
  canary's first CI run (the pilot installs `@types/pako`, which masked it).

## 0.1.2

### Patch Changes

- 3a63716: Degrade gracefully when no frontend URL resolves, instead of failing the request.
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
- da547dc: Ship `gen-registry` as a runnable JS bin (`bin/gen-registry.mjs`) instead of a
  `.ts` that needs type-stripping. On a real install the bin lives under
  `node_modules`, and Node's `--experimental-strip-types` refuses `.ts` files there
  (`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`), so the previous
  `node --experimental-strip-types …/gen-registry.ts` invocation failed in the
  prebuild hook — it only worked while the package was symlinked (resolving the
  file outside `node_modules`).
  
  Caught by migrating the mission2025 pilot off the symlink onto the published
  package. The bin is now plain ESM (JSDoc-typed), run with
  `node node_modules/@pomeg-dev/nextpress-client/bin/gen-registry.mjs …` — no flag,
  no build step, same behaviour and output. Consumers must update their
  `gen:registry` script to the `.mjs` path (README updated).

## 0.1.1

### Patch Changes

- 5e7e3e3: Docs: document the unified `NEXTPRESS_CLIENT_SECRET` in the consumer setup. The
  config example now leads with `secret` and marks the legacy `previewSecret` /
  `revalidate.secret` as migration-only fallbacks, and a new "Secrets" section
  explains the HMAC-derived per-purpose subkeys, the no-fallback rule, and the
  plugin-first revalidate-header migration order.

## 0.1.0

### Minor Changes

- 032abb4: Add a catch-all page factory so the consumer's `app/[[...slug]]/page.tsx` stops
  being ~280 lines of near-identical boilerplate copied between projects.
  
  `nextpress.page.createCatchAllPage({ … })` returns `{ Page, generateMetadata,
  generateStaticParams }`. It owns the shared logic — slug guards, settings fetch,
  coming-soon redirect, taxonomy-page detection, post/draft resolution, Yoast
  redirects, the 404 gate, JSON-LD schema URL rewriting, before/after/sidebar
  template wrapping, and the full Yoast→`Metadata` mapping. The per-client bits are
  slots: `renderTaxPage` (the brand archive component), `comingSoonPath`,
  `skipSlugs` and `renderContent` (a sensible default is provided).
  
  - Mirrors the handler pattern: the consumer page file becomes ~15 lines of
    wiring, and it is **opt-in** — a genuinely bespoke page keeps its own file
    (design rule 1 holds; the consumer still owns `app/`).
  - The canonical / `metadataBase` / OG-url rewrites now use `ctx.apiUrl`, so the
    consumer no longer reads `process.env.NEXT_PUBLIC_API_URL` in its page file.
    `frontendUrl` resolves `config.frontendUrl ?? settings.frontend_url`.
  - `buildMetadata` is also exported standalone for consumers that only want the
    Yoast mapping.
  
  Adds `html-entities` as a dependency (used to decode Yoast titles).
- a652f58: Source the frontend URL from the WordPress `frontend_url` setting, so consumers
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
- c566099: Initial pilot release. Amalgamates the three existing Nextpress frontends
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
- 1674806: Support React 19 (alongside React 18). Verified against the mission2025 pilot
  on `next@15.5` + `react@19.1`.
  
  - **Peer range widened** to `react`/`react-dom` `^18.2 || ^19`.
  - **Async block renderer typed for React 19.** `BlockRenderer` (an async Server
    Component) was typed as `React.FC`, whose return type excludes `Promise` under
    `@types/react` 19. It is now a plain async function with an explicit
    `Promise<ReactElement | null>` return; a thin `FC` alias is used at the JSX
    call site, since async components still aren't assignable to the JSX element
    type under either `@types/react` 18 or 19. No runtime change.
  
  React 19 resolves the RSC `react-server` condition mismatch that blocked the
  pilot build under React 18: `react/jsx-runtime` has no `react-server` export
  condition in 18.x, so the block parser's JSX crashed (`ReactCurrentOwner`) when
  pulled into route-handler/metadata (`react-server`) bundles. React 19's
  `jsx-runtime` is `react-server`-aware.
- e6933d5: Support a single `NEXTPRESS_CLIENT_SECRET` in place of separate preview and
  revalidate secrets (§6b). Pass it as `createNextpress({ secret })`; the package
  derives an independent subkey per purpose with HMAC, so one env var keeps
  cryptographic separation between preview-token signing and the revalidate
  webhook — a leak at one use-site doesn't expose the other.
  
  - `previewKey = HMAC_SHA256(secret, "nextpress:preview:v1")` (raw bytes) signs /
    verifies preview tokens; `revalidateToken = HMAC_SHA256(secret,
    "nextpress:revalidate:v1")` (lowercase hex) is the `x-nextpress-revalidate-secret`
    header value. The `:v1` labels let a purpose rotate without changing the base
    secret. The WordPress `nextpress` plugin derives the identical values (verified
    byte-for-byte against its PHP output).
  - **Migration is gradual.** `previewSecret` and `revalidate.secret` still work as
    legacy overrides and are accepted *alongside* `secret`: preview tokens verify
    against the derived key or the legacy raw key, and the revalidate header matches
    the derived token or the legacy secret. So a site can set both while the plugin
    flips over, then drop the legacy ones.
  - No fallback (design rule 3): if neither `secret` nor the legacy option is set,
    preview and revalidate throw. The header comparison is constant-time.

### Patch Changes

- 0366e0b: Add a consumer setup guide (`README.md`), covering `createNextpress` wiring, the
  server-only subpaths, the block registry, route one-liners, and — the part that
  isn't obvious — the Tailwind setup.
  
  The core blocks emit static Tailwind utility classes that live in the package
  source, so a consumer's Tailwind build must scan the package or those classes
  aren't generated and the core blocks render unstyled. The guide documents both
  recipes: a `content[]` entry for Tailwind 3 and an `@source` for Tailwind 4
  (which ignores `node_modules` by default). No safelist is needed — the utilities
  are literal in source and colours are applied via inline CSS variables, not
  dynamic `bg-*` classes. It also lists the semantic hook classes the package emits
  (`core-block`, `break-out`, `has-background`, `content-sidebar`, …) that a
  consumer styles in its own theme.
- b9f4dd9: Stop serializing the block registry into Client Component blocks. Surfaced by
  rendering the mission2025 pilot in a browser: any `"use client"` theme block
  (headers, footers) threw a 500 — "Functions cannot be passed directly to Client
  Components unless you explicitly expose it by marking it with 'use server'".
  
  - **`ParserContext` no longer carries the registry.** It held the `BlockRegistry`
    (a map of `import()` loader *functions*), and `BlockRenderer` passes the
    `parser` context as a prop to every resolved block — including `"use client"`
    ones. React cannot serialize those loader functions across the server/client
    boundary. `ParserContext` is now `{ apiUrl, language }` only — fully
    serializable.
  - **The registry lives in a server-only store** (`src/blocks/registry-store.ts`).
    `createBlocks` registers the merged registry once (it is a per-app constant),
    and the parser reads it back with `getActiveRegistry()` at render time instead
    of threading it through props.
  
  No change to the block component contract: core blocks and the fallback still
  receive `parser` and forward it (they only read `parser.apiUrl`). No theme block
  reads `parser`, so none is affected beyond the fix.
- 21bf0bb: Keep server-only code off the root instance so the package is safe to import
  from Client Components. Surfaced by the first real `next build` of the
  mission2025 pilot (prior verification was typecheck-only).
  
  - **Handlers moved to `@pomeg-dev/nextpress-client/handlers`.** `createHandlers`
    and the individual factories pull `next/cache` and `next/headers`, which Next
    rejects anywhere in a client-reachable graph — including behind `await
    import()`, since server-only enforcement traverses dynamic imports. They are
    no longer on the `createNextpress()` instance. The client-safe
    `REVALIDATE_SECRET_HEADER` constant moved to `src/handlers/constants.ts` and is
    still re-exported from the root.
  - **Server preview moved to `@pomeg-dev/nextpress-client/preview-server`** via
    `createPreviewServer(ctx, BlockParser)`. The token helpers pull `node:crypto`;
    the `preview` getter is off the root instance. Client preview pieces continue
    to ship from `/preview`.
  - **Version-safe `cache()`** (`src/data/cache.ts`). The data layer imported
    `cache` unconditionally from `react`, which breaks on the declared `react
    ^18.2` peer (no `cache` export). It now resolves `cache` at runtime via a
    variable key (real `cache()` when present, identity otherwise); a static
    `React.cache` member expression trips webpack's named-export analysis under
    18.2.
  - **Subpath entry files added to `files[]`.** `preview.ts`, `analytics.ts` and
    `i18n.ts` (and the new `handlers.ts`, `preview-server.ts`) were missing from
    the published `files` array, so their subpaths would 404 in the npm tarball.

<!-- Changesets prepends generated per-version sections above this line on `changeset version`. -->

## Pilot extraction — detailed notes

The sections below document the v1 pilot amalgamation, module by module. They are
the canonical hand-written record for the first release (0.1.0). From here on,
every change ships with a changeset and `changeset version` generates the terse
per-version sections above this banner.

### Package scaffold

- `createNextpress(config)` entry point, `resolveConfig` validation (throws on missing `apiUrl`, no secret fallbacks), and the internal `NextpressContext` threaded into module factories.
- `package.json` (TS-source exports, `next`/`react`/`react-dom` as peer deps), `tsconfig.json`, and Next type references.

### `data/` module

- Ported the WordPress data layer (`posts`, `menus`, `settings`, `theme`, `user-flow`) to config-bound factories. The package no longer reads `process.env`; `apiUrl` is injected via config (design rule 3).
- Canonical `posts.ts` is Mission 2026's: adds `getForm(formId)` and `hide_empty` on `getTaxTerms`. Added an optional Polylang `lang` param to `getTaxTerms` for locale-awareness.
- `getPostByPath` now returns `null` only on a genuine 404 and throws `NextpressFetchError` on any other failure, so a WordPress outage is never cached as a 404 (RECONCILIATION §1, data-layer half).
- Dropped stray debug `console.log`s found during reconciliation (25's `getTaxTerms`, B's error-branch URL logs, the unconditional `getMeta` log).
- Merged `types.ts`: `post_status` (25), `date: Date | string` and `include_metadata` (26), `BUTTON_STYLES`/`ButtonStyles`, and locale-readiness (`Block.language`, `WPQuery.lang`).

### `handlers/` module

- `nextpress.handlers.*` factories: `revalidate`, `sitemapProxy`, `draft`, `videoProxy`, `fileProxy`. Each returns a route handler object so the consumer's route file is one line. Instantiation is lazy — required config (secret, frontendUrl) is validated only when a handler is wired.
- **revalidate**: canonical synchronous settings revalidation (B), replacing 25/26's unreliable `setTimeout` staggering. Now requires a shared secret in the `x-nextpress-revalidate-secret` header (`REVALIDATE_SECRET_HEADER`), 401 on mismatch. Allowed tags `posts`/`sitemap`/`taxonomy`/`form` + `config.revalidate.extraTags`.
- **sitemapProxy**: merged — protocol-agnostic (`https?://`) hostname rewrite (Yoast http URLs), explicit `config.frontendUrl` (no env/Vercel precedence guessing), and cache configurable via `config.sitemap` defaulting to `max-age=300, stale-while-revalidate=3600`.
- **fileProxy**: adopted from Mission 2026; shares the host-allowlist helper with **videoProxy**. Both take `apiUrl` from config instead of `process.env`.
- Config additions: `frontendUrl`, `revalidate: { secret, extraTags }`, `sitemap: { cacheMaxAge, staleWhileRevalidate }`.
- Deferred: `app/api/blocks/route.ts` (reads `process.cwd()/themes` via `fs`) moves to the `blocks/` module with the registry.

### `preview/` module

- **`nextpress.preview`** — `verifyToken` / `isAuthorized` bound to `config.previewSecret`, built lazily (a non-preview consumer isn't forced to configure the secret). **No hardcoded fallback secret** (RECONCILIATION §1); throws if the secret is missing.
- **`PreviewWrapper`** — client component exported from the `@pomeg-dev/nextpress-client/preview` subpath (kept off the package root so `node:crypto` never reaches the client bundle). Canonical boilerplate version with the `!important` consent-banner (OneTrust) hide that Mission 2026 lacked; debug logging removed.
- **`nextpress.handlers.previewHealth()`** — the `/page-preview/health` compat endpoint, reporting `PREVIEW_FEATURE_VERSION` and `tokenValid`.
- **Render surfaces** (landed after the `blocks/` module, which they depend on):
  - **`PreviewCanvas`** — the full-page live canvas, moved to the `/preview` subpath as a client component. It now takes a `renderAction` prop (a bound Server Action) instead of importing a hardwired `./actions`, so the package never reads config/env to render. Unchanged bridge behaviour: `postMessage` readiness handshake, per-depth block tagging/selection, scroll-to, and the Vercel-safe "blocks travel with each call" render (no `globalThis` store).
  - **`nextpress.preview.renderPreviewBlocks(token, post, blocks)`** — verifies the token is bound to the post, then returns the merged-registry `BlockParser` as an RSC payload. This is the independently-callable auth boundary the old unauthenticated store never had.
  - **`nextpress.preview.BlockPreviewPage`** — the single-block route as a bound server component: decodes the `content` param, renders inside `PreviewWrapper`. Consumer route is one line.
  - **`PagePreviewSkeleton` / `PreviewUnauthorized`** — pure-markup placeholders on the subpath (no CSS beyond inline styles, design rule 7).
  - Consumer `page-preview/page.tsx` is now pure wiring (token gate + a one-line inline Server Action delegating to `renderPreviewBlocks`); `block-preview/page.tsx` is `export default nextpress.preview.BlockPreviewPage`. `preview-canvas.tsx` and `actions.tsx` are deleted from the consumer.
- **`utils/compression.ts`** — `decompressFromUrlSafeBase64` (B's `import * as pako` form, interop-agnostic), needed by `BlockPreviewPage`. `pako` added as a package dependency, `@types/pako` as a devDependency.
- Config: `previewSecret` consumed; `@types/node` added as a devDependency (for `node:crypto`).

### `i18n/` module

- **`generateSettingsKeys(config)`** — generates the settings-key list from a canonical base superset + per-locale `before_content_<locale>`/`after_content_<locale>` (from `config.locales`) + `config.settings.extraKeys`. Wired into `resolveConfig`, so `ctx.settingsKeys` is now populated for all consumers — this is what `getSettings` cache-tagging and the revalidate `settings` branch were waiting on. Replaces the per-project hardcoded lists (design rule 9).
- **`resolveLocalizedSetting(settings, key, lang, default)`** — resolves a per-locale setting with fallback to the unsuffixed base key (forward-looking; no source implemented per-locale content yet).
- **`LocaleProvider`** — config-driven client component on the `@pomeg-dev/nextpress-client/i18n` subpath. Locale list from `config.locales`, detection re-syncs on navigation (keyed on `usePathname`), `next-intl` wiring. The consumer supplies `messages` (no bundled translations, design rule 7). `next-intl` is an optional peer dependency.
- The three sources' `providers.tsx` were identical and the hardcoded `before_content`/per-locale notes in RECONCILIATION were stale against this snapshot — see that file for specifics.

### `blocks/` module

- **Registry-based block parser.** `nextpress.blocks.BlockParser` (and `BlockRenderer` for a single block) resolve every block through a merged registry — the consumer's `config.blocks` layered over the package core defaults — instead of the boilerplate's `fs` + `process.cwd()` + relative `themes/` dynamic imports (design rule 5). The registry, API URL and locale are threaded down a `parser` context prop to every block and inner block (design rule 9). A per-registry `WeakMap` caches resolved components; `nextpress.blocks.warm(names)` pre-loads a list (replaces `warmComponentCache`).
- **Core default blocks** (`core/block`, `group`, `columns`, `column`, `button`, `buttons`, `paragraph`, `heading`, `code`, `embed`, `image`, `quote`, `html`) ship as lazy-loaded, generic defaults, overridable per block via the consumer registry (design rule 6). **All brand-component imports stripped:** `group` dropped a `TabbedContent` organism that _both_ B and 26 imported and rendered unconditionally; `button` renders a plain WordPress anchor instead of a brand `Button` atom (and no `bg-blue-600`/`text-white`); `quote` dropped an unused `QuoteMark` icon.
- **No source actually threaded `language`** (26's parser and structural blocks were byte-identical to B); added per design rule 9 rather than ported.
- Decision #2 (`image` dimensions): **kept the `'auto'` height fallback** so images without explicit dimensions keep their aspect ratio. Decision #3 (`BUTTON_STYLES`): the core button is generic and makes no assumption about the list; `BUTTON_STYLES`/`ButtonStyles` stay exported for consumers, brand styling is a `core/button` override.
- **`bin/gen-registry.ts`** — scans a consumer's `themes/<theme>/blocks/<block>/` folders at build time and writes a `BlockRegistry` module (`acf/<theme>--<block>` → lazy `import()`), so the registry is generated once, not discovered via `fs` at render.
- **`nextpress.handlers.blocksSchema({ themesDir })`** — the deferred blocks-schema route (`app/api/blocks/route.ts`). Still reads the filesystem to report field schemas to the WordPress admin, but the absolute `themes/` directory is injected by the consumer; the package never calls `process.cwd()`.
- New runtime dependencies: `classnames`, `html-react-parser`. `utils/url.ts` pulled in early (needed by `fallback`/`paragraph`): merged `linkFilter` (25's trailing-slash normalisation + 26's `string | URL` + `stripTrailingSlash`) with the `process.env` fallback removed — the API URL arrives via the parser context.
- **`config.cacheWarmer.blocks`** — the pre-warm block list now lives in config, so it's per-consumer (the old boilerplate hardcoded a client's `acf/sommet--*` block names in `lib/cache-warmer.ts`). `nextpress.blocks.warm()` with no argument warms that list; an explicit list still overrides. The consumer's `lib/cache-warmer.ts` is deleted — `layout.tsx` calls `nextpress.blocks.warm()` directly. This closes the last blocks-epic follow-up.

### `analytics/` module

- Consolidated the three scattered GA4/GTM implementations into one module.
- **`trackGA4Event(name, params?)` / `pageview(url)`** — dataLayer push helpers on the `@pomeg-dev/nextpress-client/analytics` subpath. They keep Mission 2026's SSR + missing-dataLayer guards but **drop all console logging** (the boilerplate logged every event and every miss — RECONCILIATION §1); they push silently and no-op when GTM hasn't loaded. No global `Window` augmentation, so they never collide with a consumer's own `dataLayer` typing.
- **`GTM` component** (subpath, `"use client"`) — mounts `@next/third-parties`' `GoogleTagManager` and fires `pageview` on navigation. The container id is a **prop**, not an env read (design rule 3); the consumer passes `nextpress.analytics.gtmId`. With no id it renders and fires nothing, so it can be mounted unconditionally.
- **`nextpress.analytics`** — `{ gtmId, getPageType }`. `getPageType` is `config.analytics.pageType` if supplied, else `defaultGetPageType` — the **generic** resolver (`/` → `home`, else the first path segment). The boilerplate hardcoded Mission routes (`/contact`, `/news/`); those now belong in `config.analytics.pageType` (design rule 6).
- Config: `analytics?: { gtmId?, pageType? }`. New optional peer dependency `@next/third-parties` (declared optional; only the GTM component needs it).
- **Pilot:** mission2025's live GTM runs through its brand `CookieManager` (a CMS-driven consent manager the consumer owns), so the generic package `GTM` isn't mounted there. The pilot's `lib/gtm.ts` and `app/(extras)/gtm.tsx` were unused legacy copies — deleted. The module serves consumers that don't have a consent manager of their own.

### `seo/` module

- **`nextpress.seo.robots`** — the `robots.ts` route as a bound handler; the consumer's route is `export default nextpress.seo.robots`. The three sources' `robots.ts` were byte-identical and all read env directly (`VERCEL_ENV`, `NEXT_PUBLIC_FRONTEND_URL`, a `VERCEL_PROJECT_PRODUCTION_URL` fallback) and hardcoded client paths.
- The canonical **AI-crawler policy** (allow OAI-SearchBot/ChatGPT-User/Perplexity/…, disallow GPTBot/CCBot/Google-Extended) and the generic `_rsc` query-param disallows are package defaults. Everything project-specific moves to **`config.seo`**: `indexable` (the consumer resolves `VERCEL_ENV === "production"` and passes it — design rule 3; false ⇒ disallow everything so staging/previews aren't indexed), `robotsDisallow` (extra `*` disallow paths, e.g. the pilot's `/magazine/module`, `/themes`), and `sitemaps` (file names appended to `frontendUrl`, e.g. the pilot's Mission-only `program-sitemap.xml`). The frontend URL comes from `config.frontendUrl` — explicit, no Vercel-URL guessing (decision #1); `robots` throws if it's missing while indexable.
- Sitemap _serving_ remains the `sitemapProxy` handler; this module is just the `robots` helper. Pilot output is identical to the old hand-written route (same rule order, same sitemap list).

### `utils/` module (remainder)

- Ported the last shared utilities (identical across all three sources), all exported from the package root: `isHex` (`colors.ts`), `slugify`, `validatePassword` (`validators.ts`), `getNavItems` (`menus.ts`, builds a nav tree from a `{{nav_id-N}}` placeholder), and the content helpers from the boilerplate's `lib/utils.tsx` — `parseTemplateBlocks`, `additionalPostData`, `getRepeaterData`, `getAllCategoriesFromPosts`, `makeRepeated` (`content.ts`). (`url.ts` and `compression.ts` landed earlier, with the blocks and preview modules.)
- **Pilot:** `colors`/`validators` were unused and deleted; `getNavItems` (16 brand theme header/footer blocks), `slugify` (the `Button` atom), and `lib/utils`'s two template helpers (the catch-all `[[...slug]]` page) were repointed to the package and the copies deleted. The consumer keeps its own `utils/url.ts` — it still carries a project-specific `getFrontEndUrl` that isn't part of the package surface.

### Local consumption notes

- **Dedupe `next`/`react`:** a consumer that symlinks this package (TS source) must dedupe `next`/`react`/`react-dom` to its own copy, or Next's route validator sees two `NextRequest` types and fails. The pilot adds `paths` entries for `next`, `react`, `react-dom` in its `tsconfig.json`. Not needed once the package is installed normally.
- **es5-safe source:** the consumer's `tsconfig` applies to the shipped TS source. A consumer targeting `es5` without `downlevelIteration` rejects iterating non-array iterables (`[...new Set()]`, `for..of` over a `Set`/`Map`). Package source avoids these (e.g. `Array.from(new Set(...))`).
