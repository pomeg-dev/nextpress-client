import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidateTag, revalidatePath } from "next/cache";
import type { NextpressContext } from "../config";
import { REVALIDATE_SECRET_HEADER } from "./constants";
import { deriveRevalidateToken } from "../utils/derive-key";

export { REVALIDATE_SECRET_HEADER };

/** Constant-time check of the provided header against any accepted value. */
function headerMatches(provided: string, accepted: string[]): boolean {
  const p = Buffer.from(provided);
  let ok = false;
  for (const value of accepted) {
    const a = Buffer.from(value);
    if (a.length === p.length && crypto.timingSafeEqual(a, p)) ok = true;
  }
  return ok;
}

const BASE_ALLOWED_TAGS = ["posts", "sitemap", "taxonomy", "form"];
const ALLOWED_TAG_PREFIXES = ["post-type-", "post-ids-"];

/**
 * Revalidate route handler factory.
 *
 * - Requires a shared secret in the `x-nextpress-revalidate-secret` header
 *   (RECONCILIATION §1 / security rules). The previous unauthenticated GET let
 *   anyone bust every cache.
 * - Settings revalidation is **synchronous** (RECONCILIATION §1). `revalidateTag`
 *   only marks a tag dirty — the refetch happens lazily on the next request — so
 *   there is no thundering-herd reason to stagger. Staggering via `setTimeout`
 *   was unreliable on serverless, where the instance is frozen after the
 *   response and pending timers never fire.
 */
export function createRevalidateHandler(ctx: NextpressContext) {
  // Accept the header derived from the unified secret (§6b) and/or the legacy raw
  // `revalidate.secret`, so a site can run both while the WP plugin flips over.
  const accepted: string[] = [];
  if (ctx.secret) accepted.push(deriveRevalidateToken(ctx.secret));
  if (ctx.revalidate?.secret) accepted.push(ctx.revalidate.secret);

  if (accepted.length === 0) {
    throw new Error(
      "[nextpress] handlers.revalidate() requires a shared secret. Set `secret` in createNextpress({ secret }) (preferred) or `revalidate.secret`."
    );
  }

  const allowedTags = [...BASE_ALLOWED_TAGS, ...(ctx.revalidate?.extraTags ?? [])];
  const settingsKeys = ctx.settingsKeys;

  async function GET(request: NextRequest) {
    const provided = request.headers.get(REVALIDATE_SECRET_HEADER);
    if (!provided || !headerMatches(provided, accepted)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tag = request.nextUrl.searchParams.get("tag");
    const path = request.nextUrl.searchParams.get("path");

    if (!tag && !path) {
      return NextResponse.json({ error: "Missing tag or path parameter" }, { status: 400 });
    }

    if (tag) {
      // Revalidate every settings key synchronously.
      if (tag === "settings") {
        settingsKeys.forEach((key) => revalidateTag(key));
        return NextResponse.json({ revalidated: true, keys: settingsKeys, now: Date.now() });
      }

      // Individual settings key.
      if (settingsKeys.includes(tag)) {
        revalidateTag(tag);
        return NextResponse.json({ revalidated: true, now: Date.now(), key: tag });
      }

      const isAllowedTag = allowedTags.includes(tag);
      const isAllowedPrefix = ALLOWED_TAG_PREFIXES.some((prefix) => tag.startsWith(prefix));

      if (!isAllowedTag && !isAllowedPrefix) {
        return NextResponse.json({ error: "Invalid tag parameter" }, { status: 400 });
      }

      revalidateTag(tag);
      return NextResponse.json({ revalidated: true, now: Date.now(), tag });
    }

    // Path-based revalidation.
    if (!path!.startsWith("/")) {
      return NextResponse.json({ error: "Path must start with /" }, { status: 400 });
    }

    revalidatePath(path!);
    return NextResponse.json({ revalidated: true, now: Date.now(), path });
  }

  return { GET };
}
