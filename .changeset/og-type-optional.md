---
"@pomeg-dev/nextpress-client": patch
---

Don't 500 a page whose Yoast data has no `og_type`. `buildMetadata` always set
`openGraph.type`, and Next throws `Invalid OpenGraph type: undefined` when the
key is present but empty, so the page failed in production. The key is now
omitted when Yoast doesn't send one. Found by the new playground render canary.
