# @pomeg-dev/nextpress-client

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
