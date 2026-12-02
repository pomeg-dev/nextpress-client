// Build a Next.js `Metadata` object from a WordPress post's Yoast head JSON.
//
// This is the yoast→Metadata mapping that every consumer's `generateMetadata`
// copied verbatim. It lives here so the consumer's page file is one line. The
// API URL comes from config (`ctx.apiUrl`), never `process.env` — the old
// per-consumer copies read `process.env.NEXT_PUBLIC_API_URL` directly to rewrite
// canonical/OG URLs from the WP host to the frontend host.

import type { Metadata } from "next";
import { decode } from "html-entities";
import { stripTrailingSlash } from "../utils/url";
import { hreflangCodes } from "../i18n/locale-tag";
import type { NextpressLocalesConfig } from "../config";
import { localizeUrl, originForLanguage, type LocaleDomains } from "../i18n/localize-url";

const NOT_FOUND: Metadata = {
  title: "Not found",
  description: "Not found",
};

export { NOT_FOUND as NOT_FOUND_METADATA };

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Map `post.yoastHeadJSON` onto a Next.js `Metadata`. Returns the not-found
 * metadata when the post has no Yoast data. `apiUrl` is the WordPress base URL
 * (its occurrences in canonical/OG URLs are rewritten to `frontendUrl`);
 * `frontendUrl` is the public site URL; `path` is the request path (no leading
 * slash); `blogPublic` is the WP `blog_public` setting. `trailingSlash: false`
 * strips the trailing slash from canonical, og:url and hreflang URLs (see
 * `config.trailingSlash`); the default leaves them as WordPress sends them.
 * `locales` maps Polylang slugs to hreflang codes (`locales.hreflang`, else
 * `locales.tags`) and names the default language, whose URL also becomes
 * `x-default`. `domains` (per-locale domains, see `localizeUrl`) moves the
 * URLs of a mapped language to its own origin; omit it for today's output.
 */
export function buildMetadata(args: {
  post: any;
  apiUrl: string;
  frontendUrl: string;
  path: string;
  blogPublic?: string | number;
  trailingSlash?: boolean;
  locales?: NextpressLocalesConfig;
  domains?: LocaleDomains | null;
}): Metadata {
  const { post, apiUrl, frontendUrl, path, blogPublic, trailingSlash = true, locales, domains } =
    args;

  if (!post || !post.yoastHeadJSON) return NOT_FOUND;

  const yoast = post.yoastHeadJSON;
  const apiUrlPattern = apiUrl ? new RegExp(escapeRegExp(apiUrl), "g") : null;
  const localize = (url: string) =>
    domains ? localizeUrl(url, { domains, defaultOrigin: frontendUrl }) : url;
  const siteUrl = (url: string) => {
    const localized = localize(url);
    return trailingSlash ? localized : stripTrailingSlash(localized);
  };
  const baseOrigin = domains
    ? originForLanguage(post.language, domains, frontendUrl)
    : frontendUrl;

  yoast.title = decode(yoast.title);
  yoast.metadataBase = baseOrigin ? new URL(baseOrigin) : undefined;

  if (yoast.canonical) {
    const canonical = siteUrl(
      apiUrlPattern ? yoast.canonical.replace(apiUrlPattern, frontendUrl) : yoast.canonical
    );
    yoast.canonical = canonical;
    yoast.alternates = { canonical };
  } else if (!path || path === "") {
    yoast.alternates = { canonical: localize(`${frontendUrl}`) };
  } else {
    yoast.alternates = { canonical: siteUrl(`${frontendUrl}/${path}`) };
  }

  const languages: { [key: string]: any } = {};
  if (post.translations && typeof post.translations === "object") {
    // What the nextpress plugin sends (Polylang): `{ <slug>: <site-relative path> }`.
    // Slugs are URL prefixes, not language codes, so map them to tags.
    for (const [slug, href] of Object.entries(post.translations)) {
      if (typeof href !== "string" || !href) continue;
      const url = siteUrl(`${frontendUrl}${href}`);
      for (const code of hreflangCodes(slug, locales)) languages[code] = url;
      if (slug === locales?.default) languages["x-default"] = url;
    }
  } else if (post.hreflang && post.hreflang.length > 0) {
    languages["x-default"] = yoast.canonical || "/";
    post.hreflang.forEach((locale: { code: string; href: string }) => {
      languages[locale.code] = locale.href;
    });
  }

  let yoastRobots = "";
  if (yoast.robots) {
    yoastRobots = Object.values(yoast.robots).join(", ");
  }
  // Only noindex when WordPress explicitly discourages search engines
  // ("0", 0 or false). A missing value falls back to Yoast.
  const robots = ["0", "false"].includes(String(blogPublic)) ? "noindex, nofollow" : yoastRobots;

  return {
    title: yoast.title,
    description: yoast.description,
    robots,
    metadataBase: yoast.metadataBase,
    openGraph: {
      locale: yoast.og_locale,
      // Next validates `type` whenever the key is present and throws on
      // `undefined` (a 500 in production), so omit it when Yoast sends none.
      ...(yoast.og_type ? { type: yoast.og_type } : {}),
      title: yoast.og_title,
      description: yoast.og_description,
      url:
        yoast.og_url &&
        siteUrl(apiUrlPattern ? yoast.og_url.replace(apiUrlPattern, frontendUrl) : yoast.og_url),
      siteName: yoast.og_site_name,
      images: yoast.og_image?.map((image: any) => ({
        url: image.url,
        width: image.width,
        height: image.height,
        type: image.type,
      })),
      publishedTime: yoast.article_published_time,
      modifiedTime: yoast.article_modified_time,
    },
    twitter: {
      card: yoast.twitter_card,
      creator: yoast.author,
      images: yoast.og_image?.map((image: any) => image.url),
    },
    alternates: {
      canonical: yoast.canonical || yoast.alternates?.canonical || "/",
      languages,
    },
  };
}
