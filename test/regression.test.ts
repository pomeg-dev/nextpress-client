// Pins today's URL output for sites without a locale domain map. Every
// assertion here must keep passing unchanged once domain support lands.

import { describe, expect, it } from "vitest";
import { linkFilter } from "../src/utils/url";
import { buildMetadata } from "../src/page/metadata";
import { buildYoastRedirectUrl, rewriteSchemaUrls } from "../src/page/yoast-urls";
import { replaceWordPressUrls } from "../src/handlers/sitemap-proxy";
import { createRobots } from "../src/seo/robots";
import { detectLocale } from "../src/i18n/locale-provider";

const WP = "https://wp.example.com/site";
const SITE = "https://example.com";
const LOCALES = { default: "en", available: ["en", "fr"] };

describe("linkFilter (no map)", () => {
  it("strips the API URL and the trailing slash", () => {
    expect(linkFilter(`${WP}/about/`, WP)).toBe("/about");
    expect(linkFilter(`${WP}/fr/about/`, WP)).toBe("/fr/about");
    expect(linkFilter(`${WP}/about/`, `${WP}/`)).toBe("/about");
  });

  it("leaves documents, foreign URLs and fragments alone", () => {
    expect(linkFilter(`${WP}/wp-content/uploads/a.pdf`, WP)).toBe(
      `${WP}/wp-content/uploads/a.pdf`
    );
    expect(linkFilter("https://other.example.org/x/", WP)).toBe("https://other.example.org/x");
    expect(linkFilter("#top", WP)).toBe("#top");
    expect(linkFilter("mailto:a@example.com", WP)).toBe("mailto:a@example.com");
  });

  it("handles empty input, URL objects and a missing API URL", () => {
    expect(linkFilter(undefined, WP)).toBe("#");
    expect(linkFilter(new URL(`${WP}/about/`), WP)).toBe("/about");
    expect(linkFilter(`${WP}/about/`)).toBe(`${WP}/about`);
    expect(linkFilter("/")).toBe("/");
  });
});

function post(overrides: Record<string, any> = {}) {
  return {
    language: "fr",
    yoastHeadJSON: {
      title: "Caf&eacute;",
      description: "d",
      canonical: `${WP}/fr/cafe/`,
      og_url: `${WP}/fr/cafe/`,
      og_type: "article",
      robots: { index: "index", follow: "follow" },
    },
    translations: { en: "/cafe/", fr: "/fr/cafe/" },
    ...overrides,
  };
}

describe("buildMetadata (no map)", () => {
  it("rewrites canonical, og:url and hreflang to the frontend URL", () => {
    const m = buildMetadata({
      post: post(),
      apiUrl: WP,
      frontendUrl: SITE,
      path: "fr/cafe",
      locales: LOCALES,
    });
    expect(m.title).toBe("Café");
    expect(m.metadataBase?.toString()).toBe(`${SITE}/`);
    expect(m.alternates).toEqual({
      canonical: `${SITE}/fr/cafe/`,
      languages: {
        en: `${SITE}/cafe/`,
        "x-default": `${SITE}/cafe/`,
        fr: `${SITE}/fr/cafe/`,
      },
    });
    expect((m.openGraph as any).url).toBe(`${SITE}/fr/cafe/`);
    expect(m.robots).toBe("index, follow");
  });

  it("strips trailing slashes when trailingSlash is false", () => {
    const m = buildMetadata({
      post: post(),
      apiUrl: WP,
      frontendUrl: SITE,
      path: "fr/cafe",
      trailingSlash: false,
      locales: LOCALES,
    });
    expect(m.alternates?.canonical).toBe(`${SITE}/fr/cafe`);
    expect((m.alternates?.languages as any).en).toBe(`${SITE}/cafe`);
    expect((m.openGraph as any).url).toBe(`${SITE}/fr/cafe`);
  });

  it("falls back to the request path without a Yoast canonical", () => {
    const p = post();
    delete (p.yoastHeadJSON as any).canonical;
    const m = buildMetadata({ post: p, apiUrl: WP, frontendUrl: SITE, path: "fr/cafe" });
    expect(m.alternates?.canonical).toBe(`${SITE}/fr/cafe`);
    const home = post();
    delete (home.yoastHeadJSON as any).canonical;
    expect(
      buildMetadata({ post: home, apiUrl: WP, frontendUrl: SITE, path: "" }).alternates?.canonical
    ).toBe(SITE);
  });

  it("noindexes when blog_public is 0 and returns not-found without Yoast data", () => {
    expect(
      buildMetadata({ post: post(), apiUrl: WP, frontendUrl: SITE, path: "", blogPublic: "0" })
        .robots
    ).toBe("noindex, nofollow");
    expect(buildMetadata({ post: {}, apiUrl: WP, frontendUrl: SITE, path: "" }).title).toBe(
      "Not found"
    );
  });
});

describe("Yoast redirects and schema (no map)", () => {
  it("resolves relative targets against the frontend URL", () => {
    expect(buildYoastRedirectUrl("fr/new/", SITE, true)).toBe(`${SITE}/fr/new/`);
    expect(buildYoastRedirectUrl("fr/new", SITE, true)).toBe(`${SITE}/fr/new/`);
    expect(buildYoastRedirectUrl("fr/new/", SITE, false)).toBe(`${SITE}/fr/new`);
    expect(buildYoastRedirectUrl("https://other.example.org/x", "", true)).toBe(
      "https://other.example.org/x/"
    );
  });

  it("rewrites schema URLs from the WP host", () => {
    const schema = { "@graph": [{ "@id": `${WP}/fr/cafe/#webpage`, url: `${WP}/fr/cafe/` }] };
    expect(rewriteSchemaUrls(schema, WP, SITE)).toEqual({
      "@graph": [{ "@id": `${SITE}/fr/cafe/#webpage`, url: `${SITE}/fr/cafe/` }],
    });
    expect(rewriteSchemaUrls(schema, "", SITE)).toBe(schema);
  });
});

const SITEMAP = `<?xml version="1.0" encoding="UTF-8"?><?xml-stylesheet type="text/xsl" href="${WP}/main-sitemap.xsl"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>http://wp.example.com/site/cafe/</loc><image:image><image:loc>${WP}/wp-content/uploads/a.jpg</image:loc></image:image></url>
<url><loc>${WP}/fr/cafe/</loc></url>
<url><loc>${WP}/wp-json/x</loc></url>
</urlset>`;

describe("sitemap rewrite (no map)", () => {
  it("rewrites page URLs and keeps media and API URLs on WordPress", () => {
    expect(replaceWordPressUrls(SITEMAP, WP, SITE)).toBe(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}/cafe/</loc><image:image><image:loc>${WP}/wp-content/uploads/a.jpg</image:loc></image:image></url>
<url><loc>${SITE}/fr/cafe/</loc></url>
<url><loc>${WP}/wp-json/x</loc></url>
</urlset>`);
  });
});

describe("robots (no map)", () => {
  it("lists sitemaps on the frontend URL", async () => {
    const robots = createRobots(
      { frontendUrl: SITE, seo: { indexable: true } } as any,
      async () => ({})
    );
    const result = await robots();
    expect(result.sitemap).toEqual([
      `${SITE}/sitemap.xml`,
      `${SITE}/post-sitemap.xml`,
      `${SITE}/page-sitemap.xml`,
    ]);
  });

  it("disallows everything when not indexable", async () => {
    const robots = createRobots({ seo: { indexable: false } } as any, async () => ({}));
    expect(await robots()).toEqual({ rules: [{ userAgent: "*", disallow: "/" }] });
  });
});

describe("detectLocale (no map)", () => {
  it("reads the first path segment", () => {
    expect(detectLocale("/fr/cafe/", LOCALES)).toBe("fr");
    expect(detectLocale("/cafe/", LOCALES)).toBe("en");
    expect(detectLocale("/", LOCALES)).toBe("en");
    expect(detectLocale("/de/x", LOCALES)).toBe("en");
  });
});
