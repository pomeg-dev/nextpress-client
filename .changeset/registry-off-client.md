---
"@pomeg-dev/nextpress-client": patch
---

Stop serializing the block registry into Client Component blocks. Surfaced by
rendering the mission2025 pilot in a browser: any `"use client"` theme block
(headers, footers) threw a 500 — "Functions cannot be passed directly to Client
Components unless you explicitly expose it by marking it with 'use server'".

- **`ParserContext` no longer carries the registry.** It held the `BlockRegistry`
  (a map of `import()` loader *functions*), and `BlockRenderer` passes the
  `parser` context as a prop to every resolved block — including `"use client"`
  ones. React cannot serialize those loader functions across the server/client
  boundary. `ParserContext` is now `{ apiUrl, language }` only — fully
  serializable.
- **The registry lives in a server-only store** (`src/blocks/registry-store.ts`).
  `createBlocks` registers the merged registry once (it is a per-app constant),
  and the parser reads it back with `getActiveRegistry()` at render time instead
  of threading it through props.

No change to the block component contract: core blocks and the fallback still
receive `parser` and forward it (they only read `parser.apiUrl`). No theme block
reads `parser`, so none is affected beyond the fix.
