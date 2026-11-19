---
"@pomeg-dev/nextpress-client": minor
---

`core/image` takes its intrinsic size from `naturalWidth`/`naturalHeight` in the block data (added by the nextpress plugin) so the reserved space matches the photo's real ratio and layout shift drops. A resized image (block `width` with no `height`) now gets a height scaled to its width, which fixes Next's "width or height modified, but not the other" warning. Without the plugin data it keeps the 800×600 default, so older plugin versions behave as before apart from the warning fix.
