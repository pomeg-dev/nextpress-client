---
"@pomeg-dev/nextpress-client": patch
---

`handlers.blocksSchema` resolves `{ "$ref": "name" }` field entries from `<themesDir>/<theme>/_partials/<name>.json` again (dropped in the original extraction). Ref names containing path separators are rejected.
