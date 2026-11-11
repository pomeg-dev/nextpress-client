# nextpress-client

Shared frontend library for Nextpress (headless WordPress + Next.js) sites, published privately as `@pomeg-dev/nextpress-client`.

It replaces the frontend plumbing that every project currently copies from `nextpress-boiler` and then lets drift:

- the WordPress data layer;
- the block parser and core blocks;
- preview;
- the revalidate, draft, blocks, sitemap and proxy handlers;
- types and utilities.

The companion WordPress plugin (`nextpress`) is a separate PHP repo and is out of scope here.

## Current phase: pilot extraction

We are building v1 by **amalgamating three existing codebases**, so every bug fix and improvement in any of them ends up in the package. The work is driven by `RECONCILIATION.md`. Work through it module by module and tick items off as they land. Don't extract a file without checking its row there first.

Workspace layout (sibling checkouts):

```
~/Projects/
├── Pomegranate/
│   ├── nextpress-client/   this repo (where all edits happen)
│   └── nextpress-boiler/   reference only, never edit        (B)
└── Mission/
    ├── mission2025/        branch pilot/nextpress-client: the first consumer   (25)
    └── mission26/          second consumer, migrating with skills/nextpress-migrate   (26)
```

Each source keeps its frontend under `frontend/src` (not a bare `src`).

The reference sources are reachable from inside this workspace via symlinks under `.refs/`, so the native Read/Grep/Glob tools work without `--add-dir` (needed for VS Code sessions, where `--add-dir` isn't available):

```
.refs/boiler       → ../nextpress-boiler         (read .refs/boiler/frontend/src/…)
.refs/mission2025  → ../../Mission/mission2025
.refs/mission26    → ../../Mission/mission26
```

Recreate them with `ln -sfn <target> .refs/<name>` if missing. `.refs/` is excluded in `.vscode/settings.json`. For a terminal session you can instead start with `claude --add-dir ../nextpress-boiler --add-dir ../../Mission/mission2025 --add-dir ../../Mission/mission26`.

## Design rules (non-negotiable)

1. **Library, not app skeleton.** The package exports functions and components. Consumers own their `app/` folder: routes, layout, icon, robots, styles and brand components. An earlier attempt shared the whole `src` folder as a submodule and failed because every project needed its own routes. Don't recreate that.
2. **One entry point.** Consumers call `createNextpress(config)` once in `nextpress.config.ts`, and everything else hangs off the returned instance. All project variation goes through config, never through edits to package code.
3. **Never read `process.env` inside the package.** Values arrive via config. Required values (API URL, preview secret, revalidate secret) throw at startup if missing. **No hardcoded fallbacks for secrets, ever.** The current boilerplate ships a public fallback preview secret; that pattern dies here.
4. **Handlers are factories.** `nextpress.handlers.revalidate()` returns a route handler, and the consumer's route file is one line. A custom route is simply a file the package doesn't know about.
5. **Blocks come from a registry.** The block parser receives a `Record<string, () => Promise<Component>>` from the consumer. No `fs` checks, no `process.cwd()`, no relative imports into a consumer's `themes/` folder. `bin/gen-registry.ts` writes the registry from the consumer's `themes/<theme>/blocks/` folders.
6. **Core blocks are defaults, not locks.** Core WordPress blocks (`core/group`, `core/columns`, …) ship as defaults that a consumer can override per block in its registry. Never import a consumer or brand component into a core block. Mission 2025's `group.tsx` imports a Lumara component, which is exactly what overrides exist to avoid.
7. **No CSS.** The package ships no stylesheets and no Tailwind config. Class names on core blocks must work with Tailwind 3 and 4 consumers alike, or be passed in.
8. **Peer dependencies.** `next`, `react` and `react-dom` are peer dependencies. Never bundle them.
9. **Locale-aware by design.** Polylang support is first-class. `config.locales` drives locale detection, the per-locale settings keys (`before_content_<locale>`, `after_content_<locale>`) and the `language` prop threaded through the block parser to every block, including inner blocks. Never hardcode a locale list.

## Config surface (v1 target)

```ts
createNextpress({
  apiUrl: string,                 // WordPress base URL (required)
  frontendUrl?: string,           // override only; defaults to the WP `frontend_url` setting
  secret: string,                 // NEXTPRESS_CLIENT_SECRET; preview + revalidate subkeys derived from it, no fallback
  previewSecret?: string,         // legacy split secret, still accepted alongside `secret`
  revalidate?: { secret: string, extraTags?: string[] },  // legacy split secret (+ extra allowed tags)
  settings?: { extraKeys?: string[] },
  locales?: { default: string, available: string[] },   // omit for single-language sites
  trailingSlash?: boolean,        // mirror next.config (default true)
  coreBlocks?: { columnGap?: string, groupInnerClassName?: string },
  cacheWarmer?: { blocks?: string[] },                  // block names to warm; nothing client-specific in package
  analytics?: { gtmId?: string, pageType?: (pathname: string) => string },
  seo?: { indexable?: boolean, robotsDisallow?: string[], sitemaps?: string[] },
})
// Blocks are NOT config: `nextpress.blocks.register(registry)` in a server-only
// src/nextpress.blocks.ts, imported only where blocks render (see README).
```

Treat this as the target shape, not a frozen API. If reconciliation reveals a genuine need, extend it and note why in `CHANGELOG.md`.

## Repo layout

```
src/
├── index.ts          createNextpress
├── config.ts         config types, defaults, validation (throws on missing required values)
├── data/             posts, menus, settings, theme, user-flow, forms, taxonomies
├── blocks/           block parser (registry-based), fallback, core/ default blocks
├── preview/          token, preview canvas and wrapper, server actions
├── handlers/         revalidate, draft, blocks, sitemap-proxy, video-proxy, file-proxy
├── i18n/             locale detection, provider, settings-key generation
├── analytics/        dataLayer push, pageview, page-type resolution
├── seo/              robots and sitemap helpers
├── types.ts
└── utils/            url, slugify, compression, validators
bin/gen-registry.mjs
playground/           minimal Next.js app with fixture WordPress responses
skills/nextpress-migrate/  the consumer migration procedure (not published in the npm package)
```

## Working method

- **One module per change.** Extract a module, then wire the mission2025 pilot branch to consume it before starting the next. Order: `data/` → `handlers/` → `preview/` → `i18n/` → `blocks/` (parser and registry last; it's the hardest).
- **Consumer edits are limited to wiring.** In `../../Mission/mission2025` (branch `pilot/nextpress-client`), you may only delete the copied file, add the one-line import or route, and update `nextpress.config.ts`. If the consumer seems to need anything else, the package is missing an extension point. Fix the package instead.
- **Local consumption:** the consumer uses `transpilePackages: ['@pomeg-dev/nextpress-client']` and a symlinked checkout (`make link-client` in the consumer). v1 ships TypeScript source, so there's no build step and `"use client"` directives survive.
- **Definition of done for a module:**
  - its `RECONCILIATION.md` rows are ticked;
  - every fix listed for it is present;
  - the playground renders;
  - the mission2025 branch builds and the affected pages render identically;
  - no copy of the module remains in the consumer.

## Security rules

- `/api/revalidate` requires a shared secret (header, not query string). The current GET-without-auth endpoint lets anyone bust every cache.
- No secret fallbacks anywhere (see design rule 3).
- Preview tokens are signed with the configured secret only.
- Never log secrets, tokens or full request URLs that carry them. Remove debug `console.log`s found during reconciliation.

## Releases

- Every change gets a changeset (`npx changeset`).
- CI publishes to GitHub Packages on merge to `main`.
- Versioning is semver. Breaking changes only in a major, with a migration note in the changeset.
- Consumers upgrade through bot PRs. Nothing is pushed into consumers automatically.

## Out of scope

- The WordPress plugin.
- Consumer styling and brand components.
- Migrating projects ad hoc. Consumers migrate with `skills/nextpress-migrate`: mission2025 (pilot) is done and mission26 is next. Altea and mission-intl follow once mission26 has proven the skill.
