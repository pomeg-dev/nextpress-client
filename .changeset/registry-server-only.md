---
"@pomeg-dev/nextpress-client": patch
---

Keep theme blocks out of the browser bundle. `gen-registry` now wraps the registry in a `typeof window === "undefined"` guard, which Next replaces at build time, so the client build gets an empty registry and creates no theme-block chunks. Before, any `"use client"` component that imported `nextpress.config` (to call `getPosts` from the browser) pulled every theme block's `import()` into the client graph: Mission 2026's First Load JS went from 103 kB to 287 kB (swiper, via its carousel blocks). Blocks only render in Server Components, so nothing on the client used the registry. Consumers pick this up when `gen-registry` reruns (the `predev`/`prebuild` hook does this).
