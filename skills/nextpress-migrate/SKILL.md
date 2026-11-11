---
name: nextpress-migrate
description: Migrate a Nextpress site (headless WordPress + Next.js frontend copied from nextpress-boiler) onto the shared `@pomeg-dev/nextpress-client` package. It deletes the copied plumbing (lib/wp data layer, block parser, core blocks, preview, api route handlers, robots, sitemap proxy, i18n provider, GTM, utils), wires one `createNextpress(config)` and verifies the site renders the same. Use this whenever someone wants to move mission26, Altea, mission-intl or any other Nextpress frontend onto nextpress-client, adopt or install the client package, "remove the boilerplate copies", or replace `src/lib/wp` / `ui/block-parser.tsx` with the package. Use it even if they only name a single step (e.g. "swap the revalidate route to the package"), because the steps depend on each other.
---

# Migrate a Nextpress frontend onto `@pomeg-dev/nextpress-client`

The package replaces the plumbing every Nextpress project copied from
nextpress-boiler and let drift. A migrated site keeps its routes, layout,
styles, brand components and theme blocks; everything else becomes a call into
one `createNextpress(config)` instance. The first migration (the mission2025
pilot) went from ~3,500 copied lines to ~350 lines of wiring and rendered 1:1
with live.

The package source and its `README.md` are the API reference. This skill is
the *procedure* and what the pilot learned. Read `references/wiring.md` for the
exact file templates, and `references/gotchas.md` before you deploy.

## Ground rules

**Consumer edits are wiring.** In the site's repo you delete a copied file, add
an import or a one-line route, and edit `nextpress.config.ts`. If the site seems
to need anything else (a patched copy of a package module, an env read the
package should do, a fork of a core block), the package is missing an extension
point. Stop and fix the package instead: a PR in `nextpress-client` with a
changeset, released, then bump the site. Forking quietly here recreates the
drift the package exists to end.

Not everything in the site is plumbing, though. Brand components, theme blocks,
fonts, `themeLoader.ts`, cookie or consent managers and Tailwind configs belong
to the site. Don't refactor them as part of the migration. If you spot a
pre-existing bug in them, report it separately rather than fixing it inside the
migration diff, so the render comparison stays meaningful.

**Never lose a fix.** The package was reconciled from boiler, mission2025 and
mission26 as of 2026-11-06 (`RECONCILIATION.md` in the package repo). A site's
copy may carry a fix the package doesn't have, either because the site was
never reconciled (Altea, mission-intl) or because it changed after that date.
Before deleting a copied module, diff it against the package module (and
against boiler, to see what is project-specific):

- Project customisation (a different settings key, a brand page type, a slug
  to skip) → becomes config or a slot.
- A real fix → port it to the package first.
- Debug `console.log`s and hardcoded secret fallbacks → drop them. Never carry
  them over.

For a site that *was* a reconciliation source (mission26), only its changes
since 2026-11-06 need this check:
`git log --since=2026-11-06 --stat -- frontend/src`.

**Secrets.** Only `nextpress.config.ts` reads `process.env`; the package never
does. No fallbacks for secrets, ever: a missing secret should throw. Don't log
tokens and don't ask the user to paste one into the chat.

**Git.** Work on a branch (`migrate/nextpress-client`) unless the user says
otherwise. The user merges and deploys. Commit per phase, so a bad step is easy
to bisect.

## Phase 0: Inventory and baseline

1. Find the frontend root (usually `frontend/`) and record:
   - the Next version (the package needs 15);
   - React (18.2 and 19 are both supported, so don't upgrade as part of this);
   - Tailwind 3 or 4;
   - whether it's multi-locale (Polylang);
   - whether `package-lock.json` is gitignored;
   - which themes exist under `themes/`.
2. Build the inventory: every copied file and what replaces it. Use the mapping
   table in `references/wiring.md` § "What replaces what", and list anything
   that has no row. Those files are either site-owned or a package gap. Decide
   which before deleting anything.
3. Run the fix diff described under "Never lose a fix" and list the results.
4. Take the baseline. Do it now, before changing anything: on mission26, four
   of six package gaps showed up only in an HTML diff or a bundle-size table.
   Typecheck, build and the package playground were all green.
   - `npm run build` on the untouched branch, to confirm it passes. Record
     "First Load JS shared by all" from its output.
   - Run `next start` against a local WordPress, and save the rendered HTML for
     the representative pages: home, a standard page, a post that uses
     post-aware blocks (hero, related posts), an archive or taxonomy page if
     any, a page per locale on a multi-language site, and the 404. Also save
     `/robots.txt` and `/sitemap.xml` plus one child sitemap.
   - Write a small script that fetches the same URLs from the migrated build and
     diffs them against the baseline, after normalising away inline scripts (the
     RSC payload), hashed `/_next/static` names and cache-busting query strings.
     Reuse it after every module in Phase 3, not just at the end.

Show the user the inventory and the fix list before continuing. This is the one
checkpoint worth pausing on, because it decides what lands in the package
versus the site.

## Phase 1: Install

Follow `references/wiring.md` § Install:

- `.npmrc` with the `@pomeg-dev` scope and `${GITHUB_TOKEN}`;
- `npm install @pomeg-dev/nextpress-client`;
- `transpilePackages`.

If the lockfile is gitignored, tell the user. Vercel then resolves dependencies
fresh on every deploy. The pilot started committing its lockfile.

## Phase 2: Instance and server bindings

Create `src/nextpress.config.ts`, `src/nextpress.blocks.ts`,
`src/nextpress.handlers.ts` and `src/nextpress.preview.ts`, plus the
`gen:registry` script with `predev`/`prebuild` hooks. Run it once and commit
`src/blocks.registry.generated.ts`.

The three bindings live in separate files on purpose. `nextpress.config.ts`
is imported by client components and by every route (layout, robots, icon).
The handlers and preview pull in server-only code (`next/cache`,
`node:crypto`). The block registry must only be reachable from modules that
render blocks, or Next ships every `"use client"` theme block to every page.

## Phase 3: Replace modules, in order

Order: **data → handlers → preview → i18n → blocks → page, robots, analytics.**
Each later step depends on the earlier ones. For each module:

1. Delete the copied file(s).
2. Repoint imports with `grep -rn "<old path>" src ui themes`. Theme blocks and
   `ui/` components import utils too; the pilot touched ~40 of them.
3. Run `npx tsc --noEmit` (or the site's typecheck), then build and run the
   baseline diff script before moving on. A gap found right after the module
   that caused it is easy to place; found at the end, it isn't.

The catch-all page becomes `nextpress.page.createCatchAllPage({ ... })`. Map the
site's variations onto slots (`renderTaxPage`, `renderBefore`, `renderMain`,
`renderSidebar`, `renderAfter`, `wrapContent` for a password gate, `skipSlugs`,
`comingSoonPath`) rather than keeping the old 280-line file. Set
`trailingSlash` in config to match `next.config`'s, or redirects and canonicals
will be off by a slash.

**Customised core blocks:** if the site edited a core block (e.g. its
`group.tsx` imports a brand component), don't keep the copy in
`ui/wordpress/blocks`. Move it to a site-owned file and add it to the
`nextpress.blocks.register({ ...blocks, "core/group": ... })` call in
`nextpress.blocks.ts`.

If the site differs from a core block only in spacing (the column gap or the
padding of a group with a background), use `config.coreBlocks` instead of an
override.

## Phase 4: Tailwind

Core blocks emit static utilities from inside `node_modules`, so the site's
Tailwind must scan the package. Use the TW3 `content[]` line or the TW4
`@source` line from the package README.

The pilot rendered fine without the scan purely by coincidence: its own code
used the same classes. A site that doesn't will get silently unstyled core
blocks. So add the scan even if the pages look right.

## Phase 5: Verify

Only a real build proves this; typecheck-green has not been enough before.

1. `npm run build` passes, and gen-registry reports the expected block count.
2. Run `next start` and check:
   - each baseline page returns 200 and its HTML matches the baseline (diff the
     saved HTML; expect only hashed asset names to change);
   - an unknown slug returns 404;
   - `/robots.txt` returns 200, with `Disallow: /` unless production;
   - `/sitemap.xml` and one child sitemap return real entries with the frontend
     domain;
   - `GET /api/revalidate` returns 401 without the header;
   - `/page-preview/health` returns 200.
   - "First Load JS shared by all" in the build output is no bigger than the
     baseline's. If it grew, a non-rendering module (layout, robots, icon, a
     route handler) reaches the block registry: only modules that render blocks
     may import `nextpress.blocks.ts`, and `nextpress.config.ts` never imports
     the registry.
3. Grep for leftovers: imports of `@/lib/wp/`, `ui/block-parser`,
   `ui/wordpress/blocks`, `utils/slugify`, `cache-warmer`. Each should return
   nothing.
4. Report:
   - lines deleted versus added;
   - any package gaps found (with links to the package PRs);
   - anything site-owned you deliberately left;
   - the follow-ups in `references/gotchas.md` that apply.

## Phase 6: Vercel preview

Set the env vars from `references/wiring.md` § "Vercel env" on the Preview
environment. Deploy a preview and have the user compare it visually against
live. Revalidation needs the WordPress plugin release that sends
`x-nextpress-revalidate-secret`. Check that the site's WordPress runs it before
production; until then, WordPress edits won't reach the frontend.
