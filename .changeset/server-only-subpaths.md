---
"@pomeg-dev/nextpress-client": patch
---

Keep server-only code off the root instance so the package is safe to import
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
