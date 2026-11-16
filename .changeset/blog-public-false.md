---
"@pomeg-dev/nextpress-client": patch
---

`buildMetadata` now sets `noindex, nofollow` when WordPress sends `blog_public` as boolean `false` or `"false"`, not only `"0"`/`0`. A missing `blog_public` still falls back to the Yoast robots value.
