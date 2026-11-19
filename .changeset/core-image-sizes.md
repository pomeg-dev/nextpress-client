---
"@pomeg-dev/nextpress-client": minor
---

`core/image` can derive `sizes` from the block's alignment. Set `coreBlocks.imageSizes` (`full`, `wide`, `content`) in `createNextpress` config; a block's own `width` (px) caps the `content` value. Alignments with no entry keep the previous `sizes` string, so existing sites are unchanged until they opt in.
