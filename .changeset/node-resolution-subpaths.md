---
"@pomeg-dev/nextpress-client": patch
---

The `/types` and `/config` subpaths now resolve under TypeScript `moduleResolution: "node"`. They existed only in the `exports` map, which `"node"` ignores, so a consumer on that setting got "Cannot find module" from tsc while the build still worked. Both are now real files at the package root, like the other subpaths. (`"bundler"` is still the right setting for Next 15.)
