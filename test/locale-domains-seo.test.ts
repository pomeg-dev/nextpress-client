import { describe, expect, it, vi } from "vitest";
import { localizeSitemap, replaceWordPressUrls } from "../src/handlers/sitemap-proxy";
import { slugForHost } from "../src/i18n/localize-url";
import { createRobots } from "../src/seo/robots";
import { detectLocale } from "../src/i18n/locale-provider";

let host = "example.com";
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host }),
}));

const WP = "https://wp.example.com/site";
const SITE = "https://example.com";
const IE = "https://example.ie";
const domains = { ie: IE };

const URLSET = `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${WP}/cafe/</loc></url>
<url><loc>${WP}/ie/cafe/</loc><image:image><image:loc>${WP}/wp-content/uploads/a.jpg</image:loc></image:image></url>
<url><loc>${WP}/ie/</loc></url>
<url><loc>${WP}/ieland/</loc></url>
</urlset>`;

const INDEX = `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<sitemap><loc>${WP}/page-sitemap.xml</loc></sitemap>
</sitemapindex>`;

const rewrite = (xml: string) => replaceWordPressUrls(xml, WP, SITE);

describe("localizeSitemap", () => {
  it("is unchanged without a map", () => {
    expect(localizeSitemap(rewrite(URLSET), null, SITE, null)).toBe(rewrite(URLSET));
  });

  it("drops mapped-language URLs on the default host", () => {
    expect(localizeSitemap(rewrite(URLSET), domains, SITE, null)).toBe(
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${SITE}/cafe/</loc></url>
<url><loc>${SITE}/ieland/</loc></url>
</urlset>`
    );
  });

  it("keeps only that language's URLs on its host, moved to its origin", () => {
    expect(localizeSitemap(rewrite(URLSET), domains, SITE, "ie")).toBe(
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
<url><loc>${IE}/cafe/</loc><image:image><image:loc>${WP}/wp-content/uploads/a.jpg</image:loc></image:image></url>
<url><loc>${IE}/</loc></url>
</urlset>`
    );
  });

  it("points the sitemap index at the request host", () => {
    expect(localizeSitemap(rewrite(INDEX), domains, SITE, "ie")).toContain(
      `<loc>${IE}/page-sitemap.xml</loc>`
    );
    expect(localizeSitemap(rewrite(INDEX), domains, SITE, null)).toBe(rewrite(INDEX));
  });
});

describe("slugForHost", () => {
  it("matches the request host to a mapped origin", () => {
    expect(slugForHost("example.ie", domains)).toBe("ie");
    expect(slugForHost("Example.IE, proxy.internal", domains)).toBe("ie");
    expect(slugForHost("example.com", domains)).toBeNull();
    expect(slugForHost("localhost:3001", { ie: "http://localhost:3001" })).toBe("ie");
    expect(slugForHost(null, domains)).toBeNull();
    expect(slugForHost("example.ie", null)).toBeNull();
  });
});

describe("robots with domains", () => {
  const ctx = {
    apiUrl: WP,
    frontendUrl: SITE,
    seo: { indexable: true, sitemaps: ["sitemap.xml"] },
    locales: { default: "en", available: ["en", "ie"], domains },
  } as any;

  it("lists sitemaps on the request host", async () => {
    const robots = createRobots(ctx, async () => ({}));
    host = "example.ie";
    expect((await robots()).sitemap).toEqual([`${IE}/sitemap.xml`]);
    host = "example.com";
    expect((await robots()).sitemap).toEqual([`${SITE}/sitemap.xml`]);
  });
});

describe("detectLocale with domains", () => {
  const locales = { default: "en", available: ["en", "ie"] };
  it("prefers the mapped host, then falls back to the path", () => {
    expect(detectLocale("/cafe/", locales, IE, domains)).toBe("ie");
    expect(detectLocale("/cafe/", locales, SITE, domains)).toBe("en");
    expect(detectLocale("/ie/cafe/", locales, SITE, domains)).toBe("ie");
    expect(detectLocale("/cafe/", locales, IE, null)).toBe("en");
  });
});
