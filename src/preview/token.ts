// Stateless HMAC preview token verification.
//
// WP mints `base64url(payload).base64url(HMAC-SHA256(payload))` where payload is
// { uid, post, sid, iat, exp } signed with the preview secret (same value on
// both sides). This is the auth boundary for the preview render: the
// renderBlocks Server Action and the preview page both verify it, so there is no
// unauthenticated way to render or read a draft. `sid` isolates each editor
// session; `post` binds a token to one page (no replay across posts).
//
// Server-only (node:crypto). Runs in the Node runtime (route/action/RSC), never
// on the client — the secret must not ship to the browser.

import crypto from "node:crypto";
import type { NextpressContext } from "../config";
import { derivePreviewKey } from "../utils/derive-key";

// Bumped when the preview contract changes; surfaced by the health endpoint so
// the WP compat check can report the frontend feature version.
export const PREVIEW_FEATURE_VERSION = "1";

export type PreviewClaims = {
  uid: number;
  post: number;
  sid: string;
  iat: number;
  exp: number;
};

export type PreviewApi = {
  verifyToken: (token: string | null | undefined) => PreviewClaims | null;
  isAuthorized: (token: string | null | undefined, post: string) => boolean;
};

function b64urlToBuf(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

/**
 * Build the preview token API bound to the configured secret.
 *
 * The secret comes from config only — there is **no hardcoded fallback**
 * (RECONCILIATION §1 / design rule 3). Throws if it isn't configured.
 */
export function createPreviewApi(ctx: NextpressContext): PreviewApi {
  // Signing keys to accept: the subkey derived from the unified secret (§6b)
  // and/or the legacy raw `previewSecret`. Both may be set during a rollout so a
  // token minted by either the new or the old WP plugin still verifies; once WP
  // is on the unified secret, the legacy key can be dropped. No fallback.
  const keys: Array<Buffer | string> = [];
  if (ctx.secret) keys.push(derivePreviewKey(ctx.secret));
  if (ctx.previewSecret) keys.push(ctx.previewSecret);

  if (keys.length === 0) {
    throw new Error(
      "[nextpress] preview requires a signing secret. Set `secret` in createNextpress({ secret }) (preferred) or `previewSecret`. There is no fallback."
    );
  }

  function verifyToken(token: string | null | undefined): PreviewClaims | null {
    if (!token) return null;

    const dot = token.indexOf(".");
    if (dot < 0) return null;

    const payloadB64 = token.slice(0, dot);
    const sigB64 = token.slice(dot + 1);

    // Constant-time signature check over the exact base64url payload string,
    // against each accepted key (derived and/or legacy).
    const got = b64urlToBuf(sigB64);
    let matched = false;
    for (const key of keys) {
      const expected = crypto.createHmac("sha256", key).update(payloadB64).digest();
      if (expected.length === got.length && crypto.timingSafeEqual(expected, got)) {
        matched = true;
      }
    }
    if (!matched) {
      return null;
    }

    let claims: PreviewClaims;
    try {
      claims = JSON.parse(b64urlToBuf(payloadB64).toString("utf8"));
    } catch {
      return null;
    }

    // exp/iat are UNIX seconds (PHP time()).
    if (typeof claims.exp !== "number" || claims.exp * 1000 < Date.now()) return null;

    return claims;
  }

  /** True if the token is valid AND bound to this post id. */
  function isAuthorized(token: string | null | undefined, post: string): boolean {
    const claims = verifyToken(token);
    return !!claims && String(claims.post) === String(post);
  }

  return { verifyToken, isAuthorized };
}
