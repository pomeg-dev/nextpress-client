---
"@pomeg-dev/nextpress-client": patch
---

Keep server-component theme blocks out of the browser bundle. `gen-registry` now wraps the registry in a `typeof window === "undefined"` guard, which Next replaces at build time, so the client build gets an empty registry. Before, any `"use client"` component that imported `nextpress.config` (to call `getPosts` from the browser) also compiled every server-component theme block into the client graph. Hand-written core-block overrides in `nextpress.config.ts` need the same guard where the `import()` is written (see README, "Block registry"). As a consequence, `nextpress.blocks.registry` is `{}` in client components.

This does not move `"use client"` theme blocks, so it doesn't change Mission 2026's First Load JS or where its blocks land. Next attaches them to every server entry that reaches the registry, and because `nextpress.config.ts` imports the registry, that includes the root layout. A follow-up release moves the registry out of `nextpress.config.ts`.
