---
"@pomeg-dev/nextpress-client": minor
---

Support a single `NEXTPRESS_CLIENT_SECRET` in place of separate preview and
revalidate secrets (§6b). Pass it as `createNextpress({ secret })`; the package
derives an independent subkey per purpose with HMAC, so one env var keeps
cryptographic separation between preview-token signing and the revalidate
webhook — a leak at one use-site doesn't expose the other.

- `previewKey = HMAC_SHA256(secret, "nextpress:preview:v1")` (raw bytes) signs /
  verifies preview tokens; `revalidateToken = HMAC_SHA256(secret,
  "nextpress:revalidate:v1")` (lowercase hex) is the `x-nextpress-revalidate-secret`
  header value. The `:v1` labels let a purpose rotate without changing the base
  secret. The WordPress `nextpress` plugin derives the identical values (verified
  byte-for-byte against its PHP output).
- **Migration is gradual.** `previewSecret` and `revalidate.secret` still work as
  legacy overrides and are accepted *alongside* `secret`: preview tokens verify
  against the derived key or the legacy raw key, and the revalidate header matches
  the derived token or the legacy secret. So a site can set both while the plugin
  flips over, then drop the legacy ones.
- No fallback (design rule 3): if neither `secret` nor the legacy option is set,
  preview and revalidate throw. The header comparison is constant-time.
