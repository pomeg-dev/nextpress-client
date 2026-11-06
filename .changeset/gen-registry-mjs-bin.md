---
"@pomeg-dev/nextpress-client": patch
---

Ship `gen-registry` as a runnable JS bin (`bin/gen-registry.mjs`) instead of a
`.ts` that needs type-stripping. On a real install the bin lives under
`node_modules`, and Node's `--experimental-strip-types` refuses `.ts` files there
(`ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`), so the previous
`node --experimental-strip-types …/gen-registry.ts` invocation failed in the
prebuild hook — it only worked while the package was symlinked (resolving the
file outside `node_modules`).

Caught by migrating the mission2025 pilot off the symlink onto the published
package. The bin is now plain ESM (JSDoc-typed), run with
`node node_modules/@pomeg-dev/nextpress-client/bin/gen-registry.mjs …` — no flag,
no build step, same behaviour and output. Consumers must update their
`gen:registry` script to the `.mjs` path (README updated).
