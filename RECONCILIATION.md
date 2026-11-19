# Reconciliation: boilerplate × Mission 2025 × Mission 2026

This is the brief for building `nextpress-client` v1. For every frontend `src/` file in the three sources, it names the canonical version and the fixes to fold in. Tick items as they land in the package.

**Sources compared**

| Key | Source |
| :-- | :-- |
| **B** | `nextpress-boiler` @ `b6039b4` (2026-10-08), `frontend/src` |
| **25** | Mission 2025 frontend (zip, October 2026), `src` |
| **26** | Mission 2026 frontend (updated zip, October 2026), `src` |

**Legend:** `=` identical to B · `Δ` differs from B · `—` absent.

**Headline:** 28 files are identical across all three. These move into the package as-is, subject to the design rules in `CLAUDE.md`. The 43 files below differ somewhere. Most drift runs both ways: B has fixes the projects lack, and the projects have fixes B lacks.

---

## 1. Cross-cutting fixes (land these wherever the module goes)

- [x] **Synchronous settings revalidation.** 25 and 26 still use "staggered" `setTimeout` revalidation, which doesn't run reliably on serverless because Vercel freezes the instance after the response. B's synchronous version is canonical. *(Done in `handlers/revalidate.ts`.)*
- [x] **Authenticated revalidation.** All three accept unauthenticated GETs on `/api/revalidate`. Require a shared secret sent in a header. *(Done: `x-nextpress-revalidate-secret` header checked against `config.revalidate.secret`; 401 on mismatch. ⚠ the WordPress plugin must send this header or revalidation will 401 — coordinate before relying on it in prod.)*
- [x] **No preview-secret fallback.** All three fall back to a hardcoded secret in `page-preview/token.ts`. Remove it, and throw if the secret isn't configured. *(Done: `createPreviewApi(ctx)` throws if `previewSecret` is missing; no fallback. Built lazily so non-preview consumers aren't forced to set it.)*
- [x] **Remove debug logging:**
  - [x] `console.log(url)` in 25's `lib/wp/posts.ts` (also dropped B's stray `console.log(url)` in menus/settings/theme/user-flow error branches and the unconditional one in `getMeta`);
  - [x] `console.log`/`console.warn` on every event in B's `lib/ga4.ts` — the package's `trackGA4Event`/`pageview` push silently and no-op (SSR or missing dataLayer); no console output.
- [x] **No client-specific values in the package:**
  - [x] B's `lib/cache-warmer.ts` hardcodes `acf/sommet--*` block names (a Sommet leak; 26 inherited it, 25 removed it). *(Done: the list now lives in `config.cacheWarmer.blocks`, so it's per-consumer — no brand block names in the package. `nextpress.blocks.warm()` with no argument warms that list; an explicit list still overrides. The pilot deleted `lib/cache-warmer.ts`; `layout.tsx` calls `nextpress.blocks.warm()` directly and the block list moved into `nextpress.config.ts` with no Sommet entries.)*
  - [x] ~~26's `utils/settings-keys.ts` hardcodes per-locale keys.~~ Generated from `config.locales` via `generateSettingsKeys` (i18n module).
- [x] **Don't cache 404s caused by server errors.** 26's catch-all wraps `getPostByPath` in try/catch, so a WordPress outage isn't cached as a 404. Move this into a package page-resolution helper so every consumer gets it. **DONE:** `getPostByPath` returns `null` only on a genuine 404 and throws `NextpressFetchError` otherwise; the `createCatchAllPage` factory calls `notFound()` only on `null` / `post["404"]` and lets the error propagate. The playground canary asserts it: its fixture WP answers 503 for `/outage`, and the page must return 500, not 404.

## 2. Module by module

### Handlers → `src/handlers/`

| File | B | 25 | 26 | Canonical / action |
| :-- | :-- | :-- | :-- | :-- |
| `app/api/revalidate/route.ts` | ✓ | Δ | Δ | [x] **B** (synchronous) + header-secret auth. Allowed tags: `posts`, `sitemap`, `taxonomy`, `form`, plus `config.revalidate.extraTags` |
| `app/api/blocks/route.ts` | ✓ | Δ | Δ | [x] **`nextpress.handlers.blocksSchema({ themesDir })`.** The field-schema introspection still reads `fs`, but the absolute `themes/` dir is injected by the consumer's one-line route — the package never calls `process.cwd()` itself (design rule 3/5). Consumer route reduced to one line. **`$ref` field partials** (`themes/<theme>/_partials/<name>.json`, boiler `3c7b52df`) are resolved too |
| `app/api/sitemap-proxy/[...slug]/route.ts` | ✓ | Δ | Δ | [x] **Merged:** 25's `https?://` hostname regex (Yoast emits http URLs) · cache configurable via `config.sitemap`, defaulting to the projects' `300/3600` (decision #4) · frontend URL now explicit `config.frontendUrl`, no env guessing (decision #1) |
| `app/api/file-proxy/route.ts` | — | — | Δ | [x] **26** (new): adopted (shares host-allowlist with video-proxy) |
| `app/api/draft/route.ts`, `app/api/video-proxy/route.ts` | ✓ | = | = | [x] As-is (factories; `apiUrl` injected). *(Note: no `health/route.ts` actually exists in any source.)* |

### Preview → `src/preview/`

| File | B | 25 | 26 | Canonical / action |
| :-- | :-- | :-- | :-- | :-- |
| `app/block-preview/preview-wrapper.tsx` | ✓ | = | Δ | [x] **B**: hides OneTrust/consent banners with an `!important` stylesheet (26 lacks it). Shipped as a client component via the `@pomeg-dev/nextpress-client/preview` subpath; debug `console.log`s stripped |
| `app/page-preview/token.ts` | ✓ | = | = | [x] `createPreviewApi(ctx)` — **minus the fallback secret** (§1). Exposed as `nextpress.preview.{verifyToken,isAuthorized}` |
| `app/page-preview/health/route.ts` | ✓ | = | = | [x] `nextpress.handlers.previewHealth()` |
| `app/page-preview/page.tsx`, `block-preview/page.tsx`, `preview-canvas.tsx`, `actions.tsx` | ✓ | = | = | [x] **Converted to package components.** `preview-canvas.tsx` → `PreviewCanvas` (client, `/preview` subpath) taking a `renderAction` prop instead of a hardwired action; skeleton + unauthorized notice → `PagePreviewSkeleton`/`PreviewUnauthorized`. The RSC render + auth gate → `nextpress.preview.renderPreviewBlocks`; `block-preview` → `nextpress.preview.BlockPreviewPage` (bound server component). Consumer `page-preview/page.tsx` is now pure wiring (token gate + a one-line inline Server Action); `block-preview/page.tsx` is `export default nextpress.preview.BlockPreviewPage`. `preview-canvas.tsx` and `actions.tsx` deleted from the consumer |

### Data layer → `src/data/`

| File | B | 25 | 26 | Canonical / action |
| :-- | :-- | :-- | :-- | :-- |
| `lib/wp/posts.ts` | ✓ | Δ | Δ | [x] **26**: adds `getForm(formId)` and `getTaxTerms(taxonomy, hideEmpty, lang)` with a Polylang `lang` param · drop 25's `console.log(url)`. *(Note: 26's `types.ts`/`posts.ts` did not actually carry a `lang` param on `getTaxTerms`; added it as optional for locale-awareness. `apiUrl` now injected from config.)* |
| `lib/wp/menus.ts`, `settings.ts`, `theme.ts`, `user-flow.ts` | ✓ | = | = | [x] As-is (ported to config-bound factories) |
| `lib/cache-warmer.ts` | ✓ | Δ | = | [x] **Replaced by `config.cacheWarmer.blocks` + `nextpress.blocks.warm()`** (the registry pre-load from the blocks module). No package file needed — the block list is config, warming is a one-line call in the consumer's `layout.tsx`. Consumer `lib/cache-warmer.ts` deleted; the `logCachePerformance`/`getCacheStats` dev helper dropped (the `WeakMap` cache has no public stats surface) |
| `lib/types.ts` | ✓ | Δ | Δ | [x] **Merge:** `language?` on `Block` and `lang?` on `WPQuery` (not actually present in 26's types — added for locale-awareness), plus `BUTTON_STYLES`/`ButtonStyles` (⚠ genericness decision #3 deferred to `button.tsx`) · 25's `post_status?: string \| string[]` · also took 26's `date: Date \| string` and `include_metadata?` on `WPQuery`. `ButtonProps.style` widened to `ButtonStyles`; kept B's `icon?`. |

### i18n → `src/i18n/` (new module, from 26)

| File | B | 25 | 26 | Canonical / action |
| :-- | :-- | :-- | :-- | :-- |
| `app/providers.tsx` | ✓ | = | = | [x] **Identical across all three** (doc's "26 differs" note is stale — this snapshot has no `usePathname` re-sync and no `locales.ts` import). Shipped as a package `LocaleProvider` via the `@pomeg-dev/nextpress-client/i18n` subpath: locale list driven by `config.locales`, detection **re-syncs on navigation** (keyed on `usePathname`, the described fix, newly added), `next-intl` optional peer dep, messages passed by the consumer (no bundled translations) |
| `utils/settings-keys.ts` | ✓ | Δ | Δ | [x] **Generated** by `generateSettingsKeys(config)`: canonical base superset (B ⊇ 25 ⊇ 26) + `before_content_<locale>`/`after_content_<locale>` per `config.locales.available` + `config.settings.extraKeys`. Wired into `resolveConfig` → `ctx.settingsKeys`, which unblocks `getSettings` tagging and the revalidate `settings` branch. *(Note: no source actually had per-locale keys — added per design rule 9.)* |
| `ui/utils/locales.ts` (26, outside `src`) | — | — | Δ | [x] Replaced by `config.locales` (it only held `{ 'localhost:3000': 'en' }`) |
| `app/[[...slug]]/page.tsx` (logic only) | ✓ | Δ | Δ | [~] 26's `page.tsx` uses **unsuffixed** `before_content`/`after_content` — no per-locale resolution exists to extract. Shipped `resolveLocalizedSetting(settings, key, lang, default)` as the forward-looking helper (design rule 9); the page stays in the app (§3). 404-vs-error caching already handled by the `getPostByPath` data-layer fix |

### Blocks → `src/blocks/`

| File | B | 25 | 26 | Canonical / action |
| :-- | :-- | :-- | :-- | :-- |
| `ui/block-parser.tsx` | ✓ | = | Δ | [x] **Registry refactor.** No source actually threaded `language` (26's parser/blocks were byte-identical to B — RECONCILIATION was stale); added it per design rule 9. Replaced `fs`/`process.cwd()`/relative `themes/` dynamic imports with a merged registry (`config.blocks` over core defaults) threaded via a `parser` context prop. Per-registry `WeakMap` component cache; `warmRegistry` replaces `warmComponentCache` |
| `ui/wordpress/blocks/column.tsx` | ✓ | = | Δ | [x] Generic core block; threads `parser`/`language` to inner blocks |
| `ui/wordpress/blocks/columns.tsx` | ✓ | = | Δ | [x] Threads `parser`/`language`. (26 added no `justifyContent` here — that was `buttons.tsx`; RECONCILIATION stale.) |
| `ui/wordpress/blocks/group.tsx` | ✓ | Δ | Δ | [x] **Dropped the brand `TabbedContent` import — present and unconditionally rendered in _both_ B and 26, not just 25** (design-rule-6 leak). Kept 26's `card` CSS-var handling; threads `parser`/`language`. Tabbed groups become a `core/group` registry override |
| `ui/wordpress/blocks/quote.tsx` | ✓ | Δ | Δ | [x] **Merge:** 26 structure + 25's empty-quote guard; dropped the unused brand `QuoteMark` icon import (present but never rendered in both) |
| `ui/wordpress/blocks/button.tsx` | ✓ | Δ | Δ | [x] **Generic** (decision #3): plain `.wp-block-button`/`.wp-block-button__link` anchor, no brand `Button` atom, no `bg-blue-600`/`text-white`. `BUTTON_STYLES` kept as an exported type for consumers; the core block doesn't assume it — branded buttons are a `core/button` override |
| `ui/wordpress/blocks/image.tsx` | ✓ | = | Δ | [x] **Decision #2: keep the `'auto'` height fallback** (B/25) so images without explicit dimensions keep their aspect ratio; applied to the standalone-`<img>` branch too for consistency |
| `ui/wordpress/blocks/buttons.tsx`, `html.tsx` | — | — | Δ | [x] **26** adopted. `html.tsx` rewritten es5-safe (index loops, not `for..of` over the live `HTMLCollection`) |
| Other core blocks (`paragraph`, `heading`, `code`, `embed`) and `fallback`, `block.tsx` | ✓ | = | = | [x] As-is (generic). `paragraph`/`fallback` take `apiUrl` from the parser context for `linkFilter` (no `process.env`). **`category-archive.tsx` stays in the consumer** — it imports brand `Feed`/`Loader` and hardcodes Glion term slugs; not a generic core block |

### Analytics → `src/analytics/` (consolidate three implementations)

| File | B | 25 | 26 | Canonical / action |
| :-- | :-- | :-- | :-- | :-- |
| `lib/ga4.ts` | ✓ | — | Δ | [x] **Consolidated** into `src/analytics/`: `trackGA4Event` (B/26's push with 26's SSR + dataLayer guards, **minus all logging** — §1) + `pageview` (25's `gtm.ts` push) in `events.ts`; `defaultGetPageType` in `page-type.ts` — the **generic** version (`/` → `home`, else first segment). 26's Mission paths (`/contact`, `/news/`) are **not** baked in; `config.analytics.pageType` overrides. Pure client helpers on the `@pomeg-dev/nextpress-client/analytics` subpath |
| `lib/gtm.ts` | — | Δ | Δ | [x] (consolidated as above; `pageview` + `getPageType`) |
| `app/(extras)/gtm.tsx` | — | Δ | — | [x] `GTM` component on the `/analytics` subpath — `gtmId` is a **prop** (consumer passes `nextpress.analytics.gtmId`; never env-read in the package), self-guards to render/fire nothing without an id, fires `pageview` on navigation. **Not mounted in the pilot:** mission2025's live GTM runs through its brand `CookieManager` (CMS-driven consent manager, consumer-owned), so the pilot's `lib/gtm.ts` + `(extras)/gtm.tsx` were dead copies — deleted. The package `GTM` serves consumers without a consent manager |

### Utilities → `src/utils/`

| File | B | 25 | 26 | Canonical / action |
| :-- | :-- | :-- | :-- | :-- |
| `utils/url.ts` | ✓ | Δ | Δ | [x] **Merged both fixes** (landed with the blocks module — needed by `fallback`/`paragraph`): 25's trailing-slash normalisation before stripping + 26's `stripTrailingSlash()` and `string \| URL` support in `linkFilter`. `process.env` fallback removed — the API URL arrives via the parser context |
| `utils/compression.ts` | ✓ | Δ | Δ | [x] **B's version** (`import * as pako`, which works regardless of the consumer's `esModuleInterop`). `src/utils/compression.ts`; `pako` added as a package dependency. Used by `BlockPreviewPage` to decode the `content` query param |
| `utils/colors.ts`, `menus.ts`, `slugify.ts`, `validators.ts`, `lib/utils.tsx` | ✓ | = | = | [x] Ported as-is (identical across B/25/26). `src/utils/`: `colors.ts` (`isHex`), `slugify.ts`, `validators.ts` (`validatePassword`), `menus.ts` (`getNavItems`), and `content.ts` (the `lib/utils.tsx` helpers: `parseTemplateBlocks`/`additionalPostData`/`getRepeaterData`/`getAllCategoriesFromPosts`/`makeRepeated`) — all exported from the package root. **Pilot:** `colors`/`validators` were unused (deleted); `getNavItems` (16 theme header/footer blocks) + `slugify` (the `Button` atom) + `lib/utils`'s two template helpers (the slug page) repointed to the package, then the copies deleted. `utils/url.ts` stays in the consumer — it still holds a consumer-only `getFrontEndUrl` the package doesn't export |

## 3. Stays in the consumer app (don't extract)

| File | Notes |
| :-- | :-- |
| `app/[[...slug]]/page.tsx` | Thin; calls package helpers. Logic moves per §2 (i18n) and §1 (404 caching) |
| `app/layout.tsx`, `app/icon.tsx`, `app/robots.ts` (route file) | Brand and metadata. ✅ `robots.ts` is now `export default nextpress.seo.robots` — the AI-bot policy is a package default (`src/seo/`), and the env read (`VERCEL_ENV`) + client paths (`/magazine/module`, `program-sitemap.xml`) moved to `config.seo` (`indexable`/`robotsDisallow`/`sitemaps`). `layout.tsx`/`icon.tsx` stay app-owned |
| `app/not-found.tsx`, `app/(extras)/*` (the GTM copy under `(extras)` was dead and is deleted — see Analytics) | App-owned |
| `ui/globals.css`, `ui/globals.scss`, `ui/style.css`, `ui/style.mission.css` | Styles. 26's new `.break-out` utility stays in the app |
| `lib/figma-variables*.css.ts` (25) | Brand tokens |
| `lib/geolocation.ts`, `ui/coming-soon-bypass.tsx` (25) | Project-only features |

## 4. Dependency hygiene (consumer side, during pilot)

- [x] 26 already updated `eslint-config-next` to 15 and dropped `vercel` and `string`. Done in the 25 pilot branch (`eslint-config-next ^15.5.27`, no `vercel`/`string`). B is reference-only (never edit) — carry this over when B is migrated later.
- [ ] B: remove the stray `install` package; check whether the three.js libraries belong in a starter. **Deferred** — B is reference-only; do this when B itself is migrated post-pilot.
- [x] Package `peerDependencies`: `next ^15.5`, `react` / `react-dom` matching consumers (all three are on `18.2.0`). Set in `package.json`.

## 5. Decisions for Vic before extraction

1. ~~**Frontend URL precedence in the sitemap proxy.**~~ **RESOLVED:** dropped env guessing; `config.frontendUrl` is explicit and required by the sitemap-proxy handler (per CLAUDE.md config surface).
2. ~~**`image.tsx` dimension fallback.**~~ **RESOLVED:** keep `'auto'` (B/25). Images without explicit dimensions keep their aspect ratio instead of being forced into the 800×600 intrinsic box; the standalone-`<img>` branch now matches the figure branch.
3. ~~**`BUTTON_STYLES`.**~~ **RESOLVED:** the generic `core/button` renders a plain WordPress anchor and makes no assumption about the style list. `BUTTON_STYLES`/`ButtonStyles` stay as an exported type/const consumers may use, and a design system that wants branded buttons overrides `core/button` in its registry (where its own style list lives). So the list is neither forced generic nor hardcoded into a core block.
4. ~~**Sitemap cache defaults.**~~ **RESOLVED:** package default is the projects' `max-age=300, stale-while-revalidate=3600`, overridable via `config.sitemap`.

## 6. v1 hardening (path to production, ~1 month)

Post-extraction review (2026-11-06) against the pilot plus the other consumers. Every module is extracted and the pilot builds + renders; this section is the remaining work to make the package *shippable to a second, non-Mission client*. Evidence: route handlers are already 3–9 lines each (the factory model works), but the big app files, the config surface, and the publish path are untouched. Checked across **25** (Tailwind 3, 10-brand), **26** + **B** (Tailwind 4), and the brand-leakage grep of `src/` (clean — only de-branding comments remain).

### 6a. Abstract the catch-all page (biggest noise cut) — DONE (pending full build verify)

- [x] **`[[...slug]]/page.tsx` was 280/311/282 lines across 25/26/B, only ~60–80% shared** (62 differing lines 25↔26, 111 ↔ B). The `generateMetadata` yoast→`Metadata` mapping alone was ~120 near-identical lines. Shipped a `page` module mirroring the handler pattern (`src/page/`):
  - [x] `nextpress.page.createCatchAllPage({ slots })` returns `{ Page, generateMetadata, generateStaticParams }`. Three independent exports, so a consumer can swap any one and keep the others. Slots: `renderTaxPage` (CategoryArchive), per-region `renderBefore` / `renderMain` / `renderSidebar` / `renderAfter` (each defaulted, overridable in isolation), `comingSoonPath`, `skipSlugs`, and `renderContent` (full-body escape hatch that bypasses the region slots). `buildMetadata` (the yoast→`Metadata` map) is also exported standalone.
  - [x] The factory owns the canonical / `metadataBase` / OG-url rewrites off `ctx.apiUrl` — removing the consumer's `process.env.NEXT_PUBLIC_API_URL` reads in page.tsx (nudges 6c). `frontendUrl` resolves `ctx.frontendUrl ?? settings.frontend_url`.
  - [x] Stays within design rule 1: the consumer still owns the file and imports factories, and it is **opt-in**. Consumer `[[...slug]]/page.tsx`: ~280 → 15 lines.
  - Adds `html-entities` as a package dependency (the yoast title decode).
- [ ] **`layout.tsx`** (~110 lines, mostly shared) is abstractable the same way via `createRootLayout({ slots })`, but **lower priority** — most brand variation lives here (fonts, `CookieManager`).

### 6b. Single client secret (decision #5 — needs WP-plugin coordination)

- [x] **Collapse `NEXTPRESS_PREVIEW_SECRET` + `REVALIDATE_SECRET` into one `NEXTPRESS_CLIENT_SECRET`.** Both are WP ⇄ frontend shared secrets on the same trust boundary. `createNextpress({ secret })` derives per-purpose subkeys — `HMAC(secret, "nextpress:preview:v1")` (raw bytes, preview signing) and `HMAC(secret, "nextpress:revalidate:v1")` (lowercase hex, revalidate header) — one env var, cryptographic separation, `:v1` rotation labels. `previewSecret`/`revalidate.secret` stay as legacy overrides, **accepted alongside** `secret` so a site can migrate gradually (preview verifies against the derived or legacy key; the header matches the derived token or legacy secret). No fallback; constant-time compare. (Logging rule unchanged.) **DONE (package):** `src/utils/derive-key.ts` (server-only), config `secret`, `preview/token.ts` dual-verify, `handlers/revalidate.ts` derived/legacy + constant-time. **DONE (WP plugin, by the nextpress-boiler session, uncommitted):** `client_secret()`, derived `preview_signing_key()`, and both revalidate calls now send the `x-nextpress-revalidate-secret` header (derived hex, or legacy `NEXTPRESS_REVALIDATE_SECRET` verbatim). **Cross-verified:** PHP and Node produce identical bytes for `secret="testsecret"` (previewKey `3d8c9ad2…fe7e`, revalidate token `a4ac3129…d896`); end-to-end mint→verify roundtrip passes.
  - **Finding (corrected a wrong premise):** the plugin sent **no** revalidate header before this — `revalidate_fetch_route()`/`revalidate_specific_path()` did unauthenticated `wp_remote_get`. So revalidate auth is **net-new**, not a migration. **Sequencing (Vic):** the plugin version carrying the header must ship before a site adopts the package's authenticated revalidate, or revalidation 401s (the pilot already sets a revalidate secret, so it 401s until the plugin sends the header). The package does **not** add an unauthenticated mode — that would reopen the §1 hole.
  - **Plugin hygiene (noted):** the plugin had a hardcoded public default preview secret; under the new scheme "no secret set" is treated as insecure (admin nudge), never a working default. The frontend already never uses a fallback.
  - **Release decisions (Vic):** branch/PR for the plugin submodule (its pointer is dirty in the parent repo); when to set `NEXTPRESS_CLIENT_SECRET` on both WP and frontend together.

### 6c. Drop `NEXT_PUBLIC_FRONTEND_URL` (revisits decision #1)

- [x] **The frontend URL lives in three places:** the env var → `config.frontendUrl`; WordPress settings (`frontend_url` key, read by the consumer's `getFrontEndUrl` for canonical/yoast/schema); and the package (robots + sitemap-proxy). Vercel can't supply it — `VERCEL_URL` is the per-deploy host and `VERCEL_PROJECT_PRODUCTION_URL` is the `*.vercel.app` alias, **neither is the canonical custom domain**. WP already stores it as a single source of truth. Source `frontendUrl` from the settings the package already fetches, with `config.frontendUrl` as an optional override; delete the env var and the consumer's `getFrontEndUrl`. The new `page` module already does this fallback (`ctx.frontendUrl ?? settings.frontend_url`) — generalise it to robots/sitemap. Cost: robots/sitemap gain a settings-fetch dependency (they are already dynamic). **DONE:** shared `resolveFrontendUrl(config, getSettings?)` helper (`utils/url.ts`); `createRobots` is now async and reads the setting; `createSitemapProxyHandler` resolves per request; the data layer is threaded via `createSeoApi(ctx, data)` and `createHandlers(ctx, data?)` (consumer: `createHandlers(nextpress.config, nextpress.data)`). Consumer dropped `NEXT_PUBLIC_FRONTEND_URL` and deleted `getFrontEndUrl` (→ 6f). Verified on dev with the env var removed: home canonical/OG and robots sitemaps all resolve to `https://www.elitiumspecialty.co.uk` from the WP setting, 0 errors. `config.frontendUrl` remains an optional override.

### 6d. Tailwind 3 **and** 4 compile story (riskiest gap for other clients)

- [x] **25 is TW3** (10 per-brand JS configs + SCSS via `loadThemeStyles`); **26 + B are TW4** (`@import "tailwindcss"` / `@theme`). Future clients (e.g. appliancehero26) are TW4. The package must serve both.
  - [x] **Content scanning.** Core blocks emit **static** utilities (`container py-8`, `flex flex-col md:flex-row`, `gap-4`, `mt-4 not-italic`, `h-full w-full`, …) that live in `node_modules`, which **TW4 does not scan by default**. **Key finding:** the pilot renders only because those utilities *coincidentally* also appear in its own `./src`/`./ui` code (free-riding) — its TW3 `content[]` never included the package. A new client with different code would get silently-unstyled core blocks. **DONE:** documented both recipes in `README.md` (TW3 `content[]` entry + TW4 `@source "../../node_modules/@pomeg-dev/nextpress-client/src"`) and added the package glob to the pilot's `tailwind.config.base.js` so it no longer free-rides. No safelist needed — all utilities are literal in source and **colours use inline CSS variables (`var(--color-…)`), not dynamic `bg-*` classes**.
  - [x] **Custom classes vs design rule 7.** Core blocks also emit semantic hooks — `core-block`, `group-block`, `has-text-color`, `has-background`, `break-out`, `inner-content`, `wp-block-button(__link)`, plus the page's `content-sidebar`/`sidebar`/`no-sidebar`. **Decision:** keep them (they mirror WordPress/Gutenberg conventions and are part of the block contract — ripping them out breaks consumers whose themes already style e.g. `.break-out`), and **document them as consumer-styled hooks** in `README.md`. This honours rule 7 ("… or be passed in") without shipping CSS. Not moved to props — that would churn every core block for no real gain.
  - `loadThemeStyles` is consumer-owned, so the package is already styling-agnostic — the work was two documented wiring recipes + the class contract, not package code.

### 6e. Prove a real published install (production blocker)

- [x] **Published and consumed for real (2026-11-06).** 0.1.0 → 0.1.1 → **0.1.2** published to GitHub Packages and tagged/released. The mission2025 pilot is off the symlink: `@pomeg-dev/nextpress-client@^0.1.2` from the registry (lockfile resolves to `npm.pkg.github.com`), consumer `.npmrc` (`@pomeg-dev` scope, `${GITHUB_TOKEN}`). **Final `next build` green** (gen-registry 64 blocks, compile, type-check, 9/9 static pages) and a `next start` smoke test passes (pages 200, bogus slug 404, `/sitemap.xml` + per-type sitemaps serve real Yoast entries, `robots.txt` 200). The real install surfaced and fixed:
  - **CI on Node 20** — changesets v3 needs Node 22 (`module.enableCompileCache`); workflows bumped, `engines.node >=22`.
  - **`gen-registry` couldn't run from `node_modules`** — Node's `--experimental-strip-types` refuses `.ts` under `node_modules`; it only worked symlinked. Now plain ESM `bin/gen-registry.mjs`, no flag (0.1.2).
  - **Empty WP `frontend_url` failed requests** — the sitemap proxy 500'd and `robots` threw. Now: proxy rewrites to the request origin, robots serves rules without `Sitemap:` lines, page warns its canonical is relative (0.1.2). Found by a render-parity check against live.
  - **Pilot-side, not package:** the app needs `legacy-peer-deps=true` (react 19 vs `@react-three/drei`'s react 18 peer; its lockfile is gitignored, so Vercel resolves fresh). Its `compiler.removeConsole` strips the package's warnings in prod builds. Its afterFiles `/:path*.xml` rewrite double-rewrites direct `/api/sitemap-proxy/*.xml` hits (crawler URLs are fine). Its local Docker WP has no `frontend_url`, deliberately left unset (setting it would point WP's server-side calls at `localhost` inside the container).
  - **Open:** ~~the release workflow publishes but doesn't push tags/Releases~~ (changesets/action can't parse the v3 CLI's output; 0.1.0–0.1.2 were backfilled by hand). Now automated: `scripts/tag-release.sh` runs after the action once no changesets remain, and tags + releases the published version (idempotent). Unproven until the next release runs it. Vercel needs a `GITHUB_TOKEN` with `read:packages`. The taxonomy-archive branch is untested on the pilot (its WP has no posts page, so no archive route exists).
- History — the pre-publish verification: **`version: 0.0.0`, consumer links via symlink** (`make link-client`), so the registry-install path had **never run**. **VERIFIED (2026-11-06) via `npm pack` + a real tarball install into a throwaway consumer:** artifact is 75 files, all subpath entries + README present, no dev-only files leak, 10 `"use client"` files preserved; all 8 subpath exports resolve from a real install (`.`/`handlers`/`preview-server`/`preview`/`analytics`/`i18n`/`config`/`types`); runtime deps install; and **peer deps hoist to a single `next`/`react`** (no nested copy in the package) — so the dual-`next` gotcha below is symlink-only and does not occur on a real install. The **publish pipeline is complete**: `.github/workflows/release.yml` runs the changesets action (push to main → "Version Packages" PR → `changeset publish` to GitHub Packages, `packages: write` + `GITHUB_TOKEN` auth), `ci.yml` typechecks PRs. `README.md` now documents the consumer `.npmrc` (GitHub Packages scope + `read:packages` token). **Gated on Vic:** merge PR #2 → main, then merge the auto Version Packages PR (CI publishes **0.1.0** — the 8 changesets are a minor bump from 0.0.0); then migrate one consumer off the symlink to `@pomeg-dev/nextpress-client@^0.1.0` + a consumer `.npmrc` with a GitHub Packages token, and run its full `next build` (the final green-build proof, which also clears the caveat below for real).
  - **Known symlink-dev gotcha (found 2026-11-06):** running `npm install` *inside the package* re-populates its own `node_modules/next` + `react`, and the consumer `next build` type-check then sees **two copies of `next`** (dual-`NextRequest`), failing on the generated route validators (`api/*/route.ts`). The runtime webpack compile is fine (Next dedupes react/next); only tsc sees two type trees. Confirmed above that a real hoisted install has one copy and no such error. Until a consumer moves off the symlink, the symlinked-dev build needs the peer deps deduped to the consumer's copies.
- [x] **Make `playground/` the render canary.** It is currently empty; a rendering playground catches build breaks without needing a consumer (the project has twice hit "typecheck-green ≠ builds"). **DONE:** `playground/` is a minimal consumer wired like the pilot (config, handlers, preview, catch-all, robots, i18n provider, GTM, one theme block). `npm run playground` (`scripts/playground-check.sh`) packs the package, installs the **tarball** (not a symlink), runs gen-registry, `next build` and `next start` against a fixture WordPress (`playground/fixture-server.mjs`, shapes trimmed from the pilot's real responses), then asserts 11 routes: rendered core/theme/inner/fallback blocks, CMS link rewriting, canonical/og:url/JSON-LD rewritten to `frontend_url`, 404 for an unknown path, 500 (not 404) for a WP outage, robots, sitemap proxy, revalidate 401 without the secret, preview routes. Runs as the `playground` job in `ci.yml` on every PR.
  - **First run found a bug:** `buildMetadata` always set `openGraph.type`; when Yoast sends no `og_type`, Next throws `Invalid OpenGraph type: undefined` and the page 500s in production. Fixed by omitting the key when absent.
  - **First CI run found another:** `@types/pako` was a devDependency, but the shipped TS source imports `pako`, so any consumer without its own `@types/pako` failed `next build` type-check (the pilot has it, which masked this). Now a dependency. Local runs had passed because the playground inside the repo resolved the repo's own `node_modules`; the script now builds a copy outside the repo (`$TMPDIR/nextpress-playground`), and reproduces CI exactly.

### 6f. Dedup / noise (low effort)

- [x] **Audit consumer `utils/` against package exports** and delete copies. **DONE:** `getFrontEndUrl` deleted (→ 6c, its only caller was the pre-factory page). The package already exports `linkFilter`, `stripTrailingSlash`, `getBaseURL`, `getLastPath`, `slugify`, `getNavItems`, the `content.ts` template helpers — call sites repointed during the module extraction; no other live duplicate found.
- [x] **`gen-registry` as a `prebuild`/`predev` npm script** in the consumer so the generated registry can't drift. **DONE:** added `gen:registry` + `predev`/`prebuild` hooks to the pilot `package.json`. Verified idempotent (regenerates the committed 64-block file with no diff).

**Suggested order:** 6a (done) → 6b + 6c → 6d → 6e. 6f alongside.
