---
"@pomeg-dev/nextpress-client": patch
---

Docs: document the unified `NEXTPRESS_CLIENT_SECRET` in the consumer setup. The
config example now leads with `secret` and marks the legacy `previewSecret` /
`revalidate.secret` as migration-only fallbacks, and a new "Secrets" section
explains the HMAC-derived per-purpose subkeys, the no-fallback rule, and the
plugin-first revalidate-header migration order.
