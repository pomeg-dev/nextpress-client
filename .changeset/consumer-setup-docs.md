---
"@pomeg-dev/nextpress-client": patch
---

Add a consumer setup guide (`README.md`), covering `createNextpress` wiring, the
server-only subpaths, the block registry, route one-liners, and — the part that
isn't obvious — the Tailwind setup.

The core blocks emit static Tailwind utility classes that live in the package
source, so a consumer's Tailwind build must scan the package or those classes
aren't generated and the core blocks render unstyled. The guide documents both
recipes: a `content[]` entry for Tailwind 3 and an `@source` for Tailwind 4
(which ignores `node_modules` by default). No safelist is needed — the utilities
are literal in source and colours are applied via inline CSS variables, not
dynamic `bg-*` classes. It also lists the semantic hook classes the package emits
(`core-block`, `break-out`, `has-background`, `content-sidebar`, …) that a
consumer styles in its own theme.
