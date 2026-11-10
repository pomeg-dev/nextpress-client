---
"@pomeg-dev/nextpress-client": patch
---

Ship `@types/pako` as a dependency. The package ships TypeScript source, and
`src/utils/compression.ts` imports `pako`, so a consumer's `next build`
type-check needs its types. They were a devDependency, so a consumer that
didn't happen to install `@types/pako` itself failed to build with
`Could not find a declaration file for module 'pako'`. Found by the playground
canary's first CI run (the pilot installs `@types/pako`, which masked it).
