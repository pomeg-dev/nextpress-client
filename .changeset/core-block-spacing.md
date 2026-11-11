---
"@pomeg-dev/nextpress-client": minor
---

New `config.coreBlocks` for the two core-block spacing values that differ by site: `columnGap` (the `core/columns` gap when the block sets none, default `"2rem"`) and `groupInnerClassName` (the inner container of a `core/group` with a background, default `"container py-8"`). The defaults are the old hardcoded values, which came from the boilerplate and match Mission 2025. Mission 2026 uses `"4rem"` and `"container py-4"`. Before, a site with different spacing had to fork the core block to change one constant.
