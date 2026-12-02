# @pomeg-dev/nextpress-client

Shared frontend library for Nextpress sites (headless WordPress + Next.js). It
owns the WordPress data layer, the block parser and core blocks, preview, the
route handlers (revalidate / draft / sitemap / proxies), i18n, analytics, SEO,
and the catch-all page — so each project is wiring, not copied plumbing.

Everything hangs off one call, `createNextpress(config)`. This guide is the
consumer setup; the design rules live in `CLAUDE.md`.

## Install

`next`, `react`, `react-dom` are peer dependencies; `next-intl` and
`@next/third-parties` are optional peers (locale + analytics). The package ships
TypeScript source, so the consumer transpiles it:

```js
// next.config.js
module.exports = {
  transpilePackages: ["@pomeg-dev/nextpress-client"],
};
```

The package is published to **GitHub Packages** under the `@pomeg-dev` scope.
Point that scope at the GitHub registry and authenticate with a token that has
`read:packages`. Put the `.npmrc` next to the `package.json` you install from:
in a Nextpress site that's `frontend/`, not the repo root (npm and Vercel's Root
Directory both run from `frontend/`, so a root `.npmrc` is never read):

```ini
# frontend/.npmrc
@pomeg-dev:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

```bash
npm install @pomeg-dev/nextpress-client
```

In CI / Vercel, set `GITHUB_TOKEN` (an org PAT or the Actions token with
`read:packages`) in the build environment so the install can authenticate. During
local package development you can instead symlink a checkout (`transpilePackages`
still applies) — but note that a symlinked dev tree can surface a duplicate-`next`
type error at build time that a real hoisted install does not have.

## Configure — `src/nextpress.config.ts`

```ts
import { createNextpress } from "@pomeg-dev/nextpress-client";

const apiUrl = process.env.NEXT_PUBLIC_API_URL;
if (!apiUrl) throw new Error("NEXT_PUBLIC_API_URL is not set");

export const nextpress = createNextpress({
  apiUrl,                                       // WordPress base URL (required)

  // One secret, shared with the WordPress `nextpress` plugin. The package
  // derives an independent HMAC subkey per purpose (preview-token signing and
  // the revalidate webhook), so a single env var keeps them cryptographically
  // separate. No fallback — if it isn't set, preview and revalidate throw.
  secret: process.env.NEXTPRESS_CLIENT_SECRET,

  seo: { indexable: process.env.VERCEL_ENV === "production" },
  // frontendUrl is optional — it defaults to the WordPress `frontend_url`
  // setting. Set it only to override that (e.g. a different canonical domain).
  // trailingSlash: false,  // mirror next.config's `trailingSlash` (default true)
});

// Ergonomic re-exports for call sites:
export const { getPosts, getPostByPath, getSettings } = nextpress.data;
```

`nextpress.config.ts` is imported by client components (for data functions), so
server-only pieces are wired from dedicated subpaths instead — never off the
root instance:

```ts
// src/nextpress.handlers.ts  (server-only; imported only by route files)
import { createHandlers } from "@pomeg-dev/nextpress-client/handlers";
import { nextpress } from "@/nextpress.config";
// pass the data layer so the sitemap proxy can read the `frontend_url` setting
export const handlers = createHandlers(nextpress.config, nextpress.data);

// src/nextpress.blocks.ts  (server-only; imported only by modules that render blocks)
import { nextpress } from "@/nextpress.config";
import { blocks } from "./blocks.registry.generated";
export const { BlockParser, BlockRenderer } = nextpress.blocks.register(blocks);

// src/nextpress.preview.ts  (server-only; imported only by preview routes)
import { createPreviewServer } from "@pomeg-dev/nextpress-client/preview-server";
import { nextpress } from "@/nextpress.config";
import { BlockParser } from "@/nextpress.blocks";
export const preview = createPreviewServer(nextpress.config, BlockParser);
```

**Why blocks get their own file.** `"use client"` theme blocks have to ship to
the browser, but Next attaches them to every route whose server code reaches the
registry. The root layout, `robots.ts` and `icon.tsx` all import
`nextpress.config.ts`, so a registry passed to `createNextpress({ blocks })`
would put every client block, and its dependencies, in a chunk every page loads
(Mission 2026: 103 kB to 287 kB First Load JS). Import `nextpress.blocks.ts`
only where blocks render: the catch-all page, `not-found.tsx`, and the preview
binding. A route that renders theme blocks without it logs a warning, and the
blocks fall back. `config.blocks` still works but is deprecated.

That includes block warming: call `nextpress.blocks.warm()` at module scope in
`nextpress.blocks.ts`, after `register()`, never from the layout. Even a dynamic
`import("@/nextpress.blocks")` in `layout.tsx` puts the registry back in the
layout's graph.

## Secrets

Set **one** secret, `NEXTPRESS_CLIENT_SECRET`, to the same value here and in the
WordPress `nextpress` plugin. From it the package derives a separate key per
purpose (`nextpress:preview:v1` for preview-token signing, `nextpress:revalidate:v1`
for the `x-nextpress-revalidate-secret` revalidate header) — the plugin derives
the identical values, so the two sides interoperate without sharing a raw key per
feature. There is **no fallback**: if no secret is configured, preview and
revalidate throw.

The WordPress side needs the `nextpress` plugin from commit `45aa4c7` ("Add
NEXTPRESS_CLIENT_SECRET with derived preview and revalidate keys") or later. It
reads `NEXTPRESS_CLIENT_SECRET` and sends the `x-nextpress-revalidate-secret`
header. Revalidate is authenticated now (a shared secret in a header, never the
query string), and older plugins sent no secret at all, so on an older plugin
every revalidate request gets a 401. An older plugin also signs preview tokens
with `NEXTPRESS_PREVIEW_SECRET`, so on that environment keep `previewSecret` set,
or preview stops working.

Check the plugin **on each environment** (local, staging, production) before
dropping the old secrets. A submodule pin shows what's committed, not what's
deployed.

**Sites that already use the split secrets.** The older
`NEXTPRESS_PREVIEW_SECRET` (preview) and `REVALIDATE_SECRET` /
WordPress's `NEXTPRESS_REVALIDATE_SECRET` (revalidate) still work: pass them as
`previewSecret` and `revalidate: { secret }`. They're accepted *alongside*
`secret`, so you can set all of them while you switch over, then delete the
old ones. A new site doesn't need them.

## Block registry

Core blocks ship as defaults; theme blocks come from a generated registry:

```bash
node node_modules/@pomeg-dev/nextpress-client/bin/gen-registry.mjs \
  --themes-dir themes --import-prefix @themes \
  --out src/blocks.registry.generated.ts
```

Add it as a `predev` / `prebuild` npm script so the registry can't drift, then
register it in `src/nextpress.blocks.ts` (see above). Site entries override the
core defaults, so a hand-written core-block override goes in the same call:

```ts
// src/nextpress.blocks.ts
export const { BlockParser, BlockRenderer } = nextpress.blocks.register({
  ...blocks,
  "core/button": () => import("@ui/wordpress/blocks/button"),
});
```

The generated registry is also wrapped in `typeof window === "undefined"` (Next
replaces it at build time), so it's empty in the browser build. That matters
only for a site still passing `config.blocks`, where a client component that
imports `nextpress.config` would otherwise compile server-component blocks into
the browser bundle.

## Tailwind — the one setup step that isn't obvious

The core blocks emit **static** Tailwind utility classes (`container`, `py-8`,
`flex flex-col md:flex-row`, `gap-4`, `items-*`, `mt-4`, `not-italic`, `h-full`,
`w-full`, `absolute`, …). Those classes live in the package source, so your
Tailwind build must **scan the package** or they won't be generated and the core
blocks render unstyled. (Colours are applied via inline CSS variables, not
dynamic `bg-*` classes, so no safelist is needed — just the scan.)

### Tailwind 3

```js
// tailwind.config.js
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx}",
    "./ui/**/*.{js,ts,jsx,tsx}",
    "./themes/**/*.{js,ts,jsx,tsx}",
    // Generate the utilities the package's core blocks use:
    "./node_modules/@pomeg-dev/nextpress-client/src/**/*.{js,ts,jsx,tsx}",
  ],
  // ...theme, plugins
};
```

### Tailwind 4

Tailwind 4 ignores `node_modules` during auto-detection, so add an explicit
`@source` (path is relative to the CSS file):

```css
/* app/globals.css */
@import "tailwindcss";

/* Scan the package so core-block utilities are generated. */
@source "../../node_modules/@pomeg-dev/nextpress-client/src";
```

### Classes you style yourself

These are semantic hooks the package puts on core-block / page markup — not
Tailwind utilities. Style them in your theme (your WordPress theme usually
already does), or they're inert:

| Class | Where |
| :-- | :-- |
| `core-block`, `group-block`, `has-text-color`, `has-background`, `break-out` | core blocks (group/columns) |
| `inner-content` | core `quote` |
| `wp-block-button`, `wp-block-button__link` | core `button` |
| `content-sidebar`, `sidebar`, `no-sidebar` | the catch-all page layout |

Colour values come from CSS variables (`var(--color-<name>)`, `var(--<card>)`),
so define those custom properties in your theme.

## Routes (one-liners)

```ts
// app/api/revalidate/route.ts
import { handlers } from "@/nextpress.handlers";
export const { GET } = handlers.revalidate();

// app/robots.ts
import { nextpress } from "@/nextpress.config";
export default nextpress.seo.robots;

// app/[[...slug]]/page.tsx — the whole catch-all as a factory
import { nextpress } from "@/nextpress.config";
import "@/nextpress.blocks"; // registers the site's blocks for this route
import CategoryArchive from "@/ui/category-archive";

const page = nextpress.page.createCatchAllPage({
  renderTaxPage: ({ taxonomy, term }) => <CategoryArchive taxonomy={taxonomy} term={term} />,
  // optional per-region overrides: renderBefore / renderMain / renderSidebar / renderAfter
  // optional wrapper around the whole body, e.g. a password gate:
  // wrapContent: ({ children, post }) => post?.password ? <PasswordGate password={post.password}>{children}</PasswordGate> : children,
});
export default page.Page;
export const generateMetadata = page.generateMetadata;
export const generateStaticParams = page.generateStaticParams;
```

## Multi-language sites (Polylang)

Set `locales` in config. Its slugs are Polylang's language slugs, which are
also the URL prefixes (the default language has none). Slugs are chosen for
URLs, so they're often not valid language codes. Map those, separately for the
page's language and for hreflang:

```ts
locales: {
  default: "en-intl",
  available: ["en-intl", "en", "eu", "fr", "de", "it", "es"],
  // <html lang> and date formatting. `eu` alone means Basque.
  tags: { "en-intl": "en", eu: "en" },
  // hreflang, where it differs from `tags`. Google accepts only an ISO 639-1
  // language plus an optional ISO 3166-1 alpha-2 country: not `en-150`, not
  // `en-EU`. `false` leaves a language out (here "English EU", which has no
  // valid code); an array gives one page several codes.
  hreflang: { en: "en-GB", eu: false },
},
```

The default language's URL is also emitted as `x-default`, so this example
gives `en` + `x-default` for International English, `en-GB` for English,
nothing for English EU, and `fr`/`de`/`it`/`es` for the rest.

What the package does with it:

- **Per-language before/after content.** The catch-all page uses
  `before_content_<lang>` / `after_content_<lang>` for the page's language
  (`post.language`), falling back to `before_content` / `after_content`.
  Listing a language in `available` also makes those settings revalidatable.
- **`language` on every block.** The page passes `post.language` to the block
  parser, and core blocks pass it down to inner blocks, so a theme block can
  scope its queries with `getPosts({ lang: props.language })` or
  `getTaxTerms(taxonomy, hideEmpty, props.language)`.
- **hreflang.** One alternate per translation and code (`hreflangCodes(slug)`:
  `hreflang[slug]`, else `tags[slug]`, else the slug), plus `x-default` for the
  default language.
- **`LocaleProvider`** (`/i18n`) takes the same `locales` (pass
  `nextpress.config.locales` from the layout). The locale follows the URL even
  for a language you have no messages file for yet; only the messages fall back
  to the default language's. `useLocaleContext()` gives `locale` (the slug, for
  links) and `tag` (for `Intl.DateTimeFormat`, and it sets `<html lang>`).

### Language codes from WordPress

Rather than listing `tags` per slug, a site can take codes from Polylang: set
`tagsFromWordPress: true` and every slug **without** an explicit `tags` or
`hreflang` entry uses its Polylang locale (`en_IE` → `en-IE`) from the WordPress
`languages` setting. This keeps one shared config working across subsites with
different languages.

```ts
locales: { default: "en", available: ["en"], tagsFromWordPress: true },
```

- Precedence per slug: `hreflang[slug]`, then `tags[slug]`, then the WordPress
  locale, then the slug itself.
- Only language or language-region codes are used (`de_DE_formal` → `de-DE`);
  anything else is ignored for that slug.
- WordPress locales carry a region, so a slug that used to fall back to `fr`
  becomes `fr-FR`. Both are valid hreflang; pin `hreflang: { fr: "fr" }` if you
  want the broader code.
- For `<html lang>` in the browser, pass the setting to the provider too:
  `<LocaleProvider languages={settings?.languages} …>` (fetch
  `getSettings(["languages"])` in the layout).
- Editing a language in Polylang doesn't save the Nextpress settings page, so
  revalidate the `languages` settings tag after changing locales.

Off by default: without the flag, codes are exactly what they were.

### Serving a language from its own domain

Polylang in directory mode puts a language under a prefix (`/ie/…`). To serve it
from its own origin instead (`https://example.ie/…`) while WordPress stays where
it is, set the map in the WordPress settings (Nextpress → Locale domains, per
subsite) or in config, which wins:

```ts
locales: {
  default: "en",
  available: ["en", "ie"],
  domains: { ie: "https://example.ie" },   // optional override of the WP setting
},
```

`locales` must be set for the map to apply, even on a site that lists only one
language: single-language configs never fetch the per-locale settings.

Your `next.config` owns the routing: on the default host, redirect `/ie/:path*`
to `https://example.ie/:path*`; on `example.ie`, rewrite `/:path*` to
`/ie/:path*`. **Exclude** `/api/*`, `/draft/*`, `/_next/*`, `robots.txt` and the
sitemap files from that rewrite, and never redirect draft or preview requests to
the language domain: the draft-mode cookie lives on the default origin.

The package then makes its output agree:

- canonical, og:url, `metadataBase`, hreflang, Yoast redirects and the JSON-LD
  schema use the language's origin;
- core paragraph/button links and the fallback block point at the origin that
  serves them; on a mapped page, links to other languages become absolute;
- the sitemap proxy lists each URL on one host only, and `robots.txt` names the
  request host's sitemaps.

Client components (headers, footers) get the map from the provider. Pass it from
the root layout:

```tsx
const settings = await nextpress.data.getSettings(["locale_domains", "frontend_url"]);
<LocaleProvider
  locales={nextpress.config.locales}
  messages={messages}
  domains={settings?.locale_domains}
  defaultOrigin={nextpress.config.frontendUrl ?? settings?.frontend_url}
>
```

then localize links with the hook:

```tsx
const localize = useLocalizeUrl();
<a href={localize(linkFilter(item.url, apiUrl))}>…</a>
```

With no map set (the default), every URL is exactly what it was before. An
invalid map logs one warning and is ignored as a whole. After changing the map
outside the WordPress settings page (wp-cli, a script), revalidate the
`locale_domains` settings tag.

## Developing this package

`npm run typecheck` is not enough: the tarball contents, a real `node_modules` install and `next build` have each broken while tsc passed. Before opening a PR, run:

```bash
npm run playground
```

It packs the package, copies `playground/` (a minimal consumer) outside the repo so nothing resolves from this repo's `node_modules`, installs the tarball into it, builds it against fixture WordPress responses (`playground/fixtures/wp`) and smoke-tests the routes. CI runs the same check on every PR. When you add a feature that changes what a page renders, add a fixture and an assertion in `scripts/playground-check.sh`.

See `RECONCILIATION.md` for module status and the v1-hardening checklist.
