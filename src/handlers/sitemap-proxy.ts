import { NextRequest, NextResponse } from "next/server";
import type { NextpressContext } from "../config";
import { resolveFrontendUrl, warnMissingFrontendUrl } from "../utils/url";
import { localizeUrlsInText, slugForHost, type LocaleDomains } from "../i18n/localize-url";
import { createLocaleUrlsResolver } from "../i18n/locale-urls";

/** Fetches settings when `config.frontendUrl` isn't set (see `resolveFrontendUrl`). */
type GetSettings = (keys: string[]) => Promise<any>;

const USER_AGENT = "Next.js Sitemap Proxy/1.0";
const ACCEPT = "application/xml, text/xml, */*";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Rewrite a Yoast sitemap from the WordPress host to the frontend host, keeping
 * media and admin URLs on WordPress. Pure, so it can be tested in isolation.
 */
export function replaceWordPressUrls(
  content: string,
  wordpressUrl: string,
  frontendUrl: string
): string {
  // Match the WordPress host under either protocol, so http and https URLs in
  // the sitemap are both rewritten.
  const hostnameRegex = new RegExp(
    `https?://${escapeRegExp(wordpressUrl.replace(/^https?:\/\//, ""))}`,
    "g"
  );

  let updated = content;

  // Remove XSL stylesheet references to prevent CORS issues.
  updated = updated.replace(/<\?xml-stylesheet[^>]*\?>/gi, "");

  // Replace the WordPress domain with the frontend domain.
  updated = updated.replace(hostnameRegex, frontendUrl);

  // Keep WordPress URLs for media files and admin resources.
  updated = updated.replace(
    new RegExp(`${escapeRegExp(frontendUrl)}/wp-content/`, "g"),
    `${wordpressUrl}/wp-content/`
  );

  const wordpressOnlyPaths = ["/wp-admin/", "/wp-includes/", "/wp-json/"];
  wordpressOnlyPaths.forEach((p) => {
    updated = updated.replace(
      new RegExp(`${escapeRegExp(frontendUrl)}${p}`, "g"),
      `${wordpressUrl}${p}`
    );
  });

  return updated;
}

/**
 * Split a (frontend-rewritten) sitemap by host for per-locale domains, so each
 * URL is listed on exactly one host:
 * - on a mapped host (`hostSlug`), keep only that language's `<url>` entries,
 *   moved to its origin, and point sitemap-index entries at that origin;
 * - on the default host, drop the mapped languages' `<url>` entries.
 * No map → unchanged.
 */
export function localizeSitemap(
  xml: string,
  domains: LocaleDomains | null | undefined,
  defaultOrigin: string,
  hostSlug: string | null
): string {
  if (!domains || !defaultOrigin) return xml;
  const base = defaultOrigin.replace(/\/+$/, "");

  const slugOfLoc = (loc: string): string | null => {
    for (const slug of Object.keys(domains)) {
      if (new RegExp(`^${escapeRegExp(`${base}/${slug}`)}(?:[/?#]|$)`).test(loc)) return slug;
    }
    return null;
  };

  let out = xml.replace(/<url(?:\s[^>]*)?>[\s\S]*?<\/url>\s*/g, (entry) => {
    const loc = /<loc>\s*([^<]*?)\s*<\/loc>/.exec(entry)?.[1] ?? "";
    const slug = slugOfLoc(loc);
    return (hostSlug ? slug === hostSlug : slug === null) ? entry : "";
  });

  if (hostSlug) {
    const origin = domains[hostSlug];
    out = localizeUrlsInText(out, { [hostSlug]: origin }, base);
    out = out.replace(/<sitemap(?:\s[^>]*)?>[\s\S]*?<\/sitemap>/g, (entry) =>
      entry.split(`${base}/`).join(`${origin}/`)
    );
  }
  return out;
}

/**
 * Sitemap proxy route handler factory.
 *
 * Fetches Yoast sitemaps from WordPress and rewrites the WordPress hostname to
 * the public frontend URL. Merged from the three sources:
 * - Protocol-agnostic hostname match (`https?://`): Yoast may emit `http` URLs
 *   even when the site is `https` (Mission 2025).
 * - Cache durations are configurable, defaulting to the projects' `300/3600`.
 * - The frontend URL is `config.frontendUrl` when set, else the WordPress
 *   `frontend_url` setting (decision #1 / §6c) — resolved per request, no
 *   `VERCEL_*`/env guessing. `getSettings` (from the data layer) enables the
 *   setting fallback. If both are empty, it rewrites to the request origin and
 *   warns once, rather than failing the sitemap.
 */
export function createSitemapProxyHandler(ctx: NextpressContext, getSettings?: GetSettings) {
  const wordpressUrl = ctx.apiUrl;
  const { cacheMaxAge, staleWhileRevalidate } = ctx.sitemap;
  const localeUrls = createLocaleUrlsResolver(ctx, getSettings);

  function buildWordPressSitemapUrl(slug: string[]): string {
    if (!slug || slug.length === 0) {
      return `${wordpressUrl}/sitemap_index.xml`;
    }

    const sitemapPath = slug.join("/");

    if (sitemapPath.includes("sitemap") && sitemapPath.endsWith(".xml")) {
      return `${wordpressUrl}/${sitemapPath}`;
    } else if (sitemapPath === "sitemap_index.xml" || sitemapPath === "sitemap.xml") {
      return `${wordpressUrl}/sitemap_index.xml`;
    } else {
      return `${wordpressUrl}/${sitemapPath}`;
    }
  }

  async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ slug: string[] }> }
  ): Promise<NextResponse> {
    const { slug = [] } = await params;

    let frontendUrl = await resolveFrontendUrl(ctx.frontendUrl, getSettings);
    if (!frontendUrl) {
      // The request's own origin is the host this sitemap is served from, so it
      // is the right rewrite target when neither config nor WordPress names one.
      frontendUrl = request.nextUrl.origin;
      warnMissingFrontendUrl("handlers.sitemapProxy", "Rewriting sitemap URLs to the request origin.");
    }

    // Per-locale domains: which language's host this request arrived on.
    const { domains } = await localeUrls();
    const hostSlug = domains
      ? slugForHost(
          request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
          domains
        )
      : null;

    const upstreamUrl = buildWordPressSitemapUrl(slug);

    try {
      const upstreamResponse = await fetch(upstreamUrl, {
        headers: { "User-Agent": USER_AGENT, Accept: ACCEPT },
        redirect: "manual",
      });

      let content: string;
      let contentType = "text/xml";

      if (upstreamResponse.status >= 300 && upstreamResponse.status < 400) {
        const location = upstreamResponse.headers.get("location");
        if (!location) {
          throw new Error("Redirect response missing location header");
        }
        const locationURL = new URL(location, upstreamUrl);

        // Only follow redirects to the same WordPress domain.
        if (!locationURL.href.includes(wordpressUrl)) {
          throw new Error(`Redirect to external domain not allowed: ${locationURL.href}`);
        }

        const redirectResponse = await fetch(locationURL.href, {
          headers: { "User-Agent": USER_AGENT, Accept: ACCEPT },
        });
        if (!redirectResponse.ok) {
          throw new Error(`Redirect failed with status: ${redirectResponse.status}`);
        }
        content = await redirectResponse.text();
        contentType = redirectResponse.headers.get("content-type") || "text/xml";
      } else if (!upstreamResponse.ok) {
        if (upstreamResponse.status === 404) {
          return new NextResponse(`Sitemap not found at: ${upstreamUrl}`, {
            status: 404,
            headers: { "Content-Type": "text/plain" },
          });
        }
        throw new Error(`WordPress returned status: ${upstreamResponse.status}`);
      } else {
        content = await upstreamResponse.text();
        contentType = upstreamResponse.headers.get("content-type") || "text/xml";
      }

      // Verify we got XML content.
      if (
        !content.includes("<?xml") &&
        !content.includes("<urlset") &&
        !content.includes("<sitemapindex")
      ) {
        throw new Error("Upstream response was not XML");
      }

      const processedContent = localizeSitemap(
        replaceWordPressUrls(content, wordpressUrl, frontendUrl),
        domains,
        frontendUrl,
        hostSlug
      );

      return new NextResponse(processedContent, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Cache-Control": `public, max-age=${cacheMaxAge}, stale-while-revalidate=${staleWhileRevalidate}`,
          "X-Robots-Tag": "noindex, follow",
        },
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";

      // Minimal fallback sitemap so crawlers get a valid document on error.
      const fallbackSitemap = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Fallback sitemap due to error: ${errorMessage} -->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${hostSlug && domains ? domains[hostSlug] : frontendUrl}</loc>
    <lastmod>${new Date().toISOString()}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>`;

      return new NextResponse(fallbackSitemap, {
        status: 200,
        headers: {
          "Content-Type": "text/xml",
          "Cache-Control": "public, max-age=300",
          "X-Robots-Tag": "noindex, follow",
        },
      });
    }
  }

  return { GET };
}
