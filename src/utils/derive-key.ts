// Per-purpose key derivation for the unified `NEXTPRESS_CLIENT_SECRET` (§6b).
//
// One shared secret, two purposes (preview-token signing, revalidate-webhook
// auth). Rather than reuse the raw secret for both — so a leak at one use-site
// exposes the other — we derive an independent subkey per purpose with HMAC. The
// WordPress `nextpress` plugin derives the SAME values, so the labels and
// encodings here are a cross-repo contract and must not change without bumping
// the `:vN` suffix (which rotates one purpose without touching the base secret).
//
// Server-only (`node:crypto`). Imported only by the server-only token/handler
// modules — never by the root instance, which must stay client-importable.

import crypto from "node:crypto";

/** HMAC message for the preview-signing subkey. Mirrored in the WP plugin. */
export const PREVIEW_KEY_LABEL = "nextpress:preview:v1";
/** HMAC message for the revalidate header token. Mirrored in the WP plugin. */
export const REVALIDATE_TOKEN_LABEL = "nextpress:revalidate:v1";

/**
 * Preview-signing subkey: `HMAC_SHA256(key = secret, msg = PREVIEW_KEY_LABEL)`
 * as raw bytes. Used as the HMAC key that signs/verifies the preview token
 * (`HMAC_SHA256(key = previewKey, msg = payloadB64)`).
 */
export function derivePreviewKey(secret: string): Buffer {
  return crypto.createHmac("sha256", secret).update(PREVIEW_KEY_LABEL).digest();
}

/**
 * Revalidate header token: `HMAC_SHA256(key = secret, msg = REVALIDATE_TOKEN_LABEL)`
 * as lowercase hex. The plugin sends this as the `x-nextpress-revalidate-secret`
 * header value; the handler derives the same and constant-time compares.
 */
export function deriveRevalidateToken(secret: string): string {
  return crypto.createHmac("sha256", secret).update(REVALIDATE_TOKEN_LABEL).digest("hex");
}
