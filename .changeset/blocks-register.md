---
"@pomeg-dev/nextpress-client": minor
---

New `nextpress.blocks.register(registry)` keeps `"use client"` theme blocks off pages that don't render them. Next attaches a client block to every route whose server code reaches the registry. Passed to `createNextpress({ blocks })`, the registry is reached through `nextpress.config.ts`, which the root layout, `robots.ts` and `icon.tsx` all import, so every client block and its dependencies landed in a chunk every page loads. On Mission 2026 that raised First Load JS from 103 kB to 287 kB; with this change it measures 108 kB.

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
