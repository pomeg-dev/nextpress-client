import { describe, expect, it } from "vitest";
import { linkFilter } from "../src/utils/url";
import { linkOptions } from "../src/blocks/types";
import { buildMetadata } from "../src/page/metadata";
import { buildYoastRedirectUrl, rewriteSchemaUrls } from "../src/page/yoast-urls";
import { localizeUrl } from "../src/i18n/localize-url";
import { createLocaleUrlsResolver } from "../src/i18n/locale-urls";

const WP = "https://wp.example.com/site";
const SITE = "https://example.com";
const IE = "https://example.ie";
const domains = { ie: IE };
const LOCALES = { default: "en", available: ["en", "ie"] };

describe("linkFilter with domains", () => {
  const opts = { domains, defaultOrigin: SITE };
  it("maps links on a default-language page", () => {
    expect(linkFilter(`${WP}/ie/about/`, WP, { ...opts, language: "en" })).toBe(`${IE}/about`);
    expect(linkFilter(`${WP}/about/`, WP, { ...opts, language: "en" })).toBe("/about");
  });

  it("anchors default-language links on a mapped page", () => {
    expect(linkFilter(`${WP}/about/`, WP, { ...opts, language: "ie" })).toBe(`${SITE}/about`);
    expect(linkFilter(`${WP}/ie/about/`, WP, { ...opts, language: "ie" })).toBe(`${IE}/about`);
    expect(linkFilter(`${WP}/wp-content/uploads/a.pdf`, WP, { ...opts, language: "ie" })).toBe(
      `${WP}/wp-content/uploads/a.pdf`
    );
  });

  it("is unchanged with empty options", () => {
    expect(linkFilter(`${WP}/ie/about/`, WP, {})).toBe("/ie/about");
    expect(linkFilter(`${WP}/ie/about/`, WP, { domains: null, language: "ie" })).toBe("/ie/about");
  });
});

describe("linkOptions", () => {
  it("is undefined when the parser has no map", () => {
    expect(linkOptions(undefined)).toBeUndefined();
    expect(linkOptions({ apiUrl: WP, language: "ie" })).toBeUndefined();
  });

  it("threads the map and prefers the block's language", () => {
    const parser = { apiUrl: WP, language: "en", domains, defaultOrigin: SITE };
    expect(linkOptions(parser)).toEqual({ domains, defaultOrigin: SITE, language: "en" });
    expect(linkOptions(parser, "ie")).toEqual({ domains, defaultOrigin: SITE, language: "ie" });
  });
});

function iePost() {
  return {
    language: "ie",
    yoastHeadJSON: {
      title: "Cafe",
      canonical: `${WP}/ie/cafe/`,
      og_url: `${WP}/ie/cafe/`,
    },
    translations: { en: "/cafe/", ie: "/ie/cafe/" },
  };
}

describe("buildMetadata with domains", () => {
  it("moves a mapped page's URLs to its origin", () => {
    const m = buildMetadata({
      post: iePost(),
      apiUrl: WP,
      frontendUrl: SITE,
      path: "ie/cafe",
      locales: LOCALES,
      domains,
    });
    expect(m.metadataBase?.toString()).toBe(`${IE}/`);
    expect(m.alternates).toEqual({
      canonical: `${IE}/cafe/`,
      languages: { en: `${SITE}/cafe/`, "x-default": `${SITE}/cafe/`, ie: `${IE}/cafe/` },
    });
    expect((m.openGraph as any).url).toBe(`${IE}/cafe/`);
  });

  it("keeps default-language pages on the default origin, with mapped hreflang", () => {
    const p = { ...iePost(), language: "en" };
    p.yoastHeadJSON = { title: "Cafe", canonical: `${WP}/cafe/`, og_url: `${WP}/cafe/` };
    const m = buildMetadata({
      post: p,
      apiUrl: WP,
      frontendUrl: SITE,
      path: "cafe",
      trailingSlash: false,
      locales: LOCALES,
      domains,
    });
    expect(m.metadataBase?.toString()).toBe(`${SITE}/`);
    expect(m.alternates?.canonical).toBe(`${SITE}/cafe`);
    expect((m.alternates?.languages as any).ie).toBe(`${IE}/cafe`);
  });

  it("maps the path fallback without a Yoast canonical", () => {
    const p = iePost();
    delete (p.yoastHeadJSON as any).canonical;
    const m = buildMetadata({ post: p, apiUrl: WP, frontendUrl: SITE, path: "ie/cafe", domains });
    expect(m.alternates?.canonical).toBe(`${IE}/cafe`);
  });
});

describe("Yoast rewrites with domains", () => {
  it("maps relative redirect targets", () => {
    const url = buildYoastRedirectUrl("ie/new/", SITE, true);
    expect(localizeUrl(url, { domains, defaultOrigin: SITE })).toBe(`${IE}/new/`);
  });

  it("maps schema URLs", () => {
    const schema = { "@graph": [{ "@id": `${WP}/ie/cafe/#webpage`, url: `${WP}/cafe/` }] };
    expect(rewriteSchemaUrls(schema, WP, SITE, domains)).toEqual({
      "@graph": [{ "@id": `${IE}/cafe/#webpage`, url: `${SITE}/cafe/` }],
    });
  });
});

describe("createLocaleUrlsResolver", () => {
  const ctx = (extra: Record<string, any> = {}) => ({ apiUrl: WP, ...extra }) as any;

  it("never fetches for single-language sites", async () => {
    let calls = 0;
    const resolve = createLocaleUrlsResolver(ctx(), async () => (calls++, {}));
    expect(await resolve()).toEqual({ domains: null, defaultOrigin: "", languageTags: null });
    expect(calls).toBe(0);
  });

  it("reads the setting and the frontend URL", async () => {
    let keys: string[] = [];
    const resolve = createLocaleUrlsResolver(ctx({ locales: LOCALES }), async (k) => {
      keys = k;
      return { locale_domains: { ie: `${IE}/` }, frontend_url: `${SITE}/` };
    });
    expect(await resolve()).toEqual({ domains, defaultOrigin: SITE, languageTags: null });
    expect(keys).toEqual(["locale_domains", "frontend_url"]);
  });

  it("skips the fetch when config supplies both values", async () => {
    let calls = 0;
    const resolve = createLocaleUrlsResolver(
      ctx({ locales: { ...LOCALES, domains }, frontendUrl: SITE }),
      async () => (calls++, {})
    );
    expect(await resolve()).toEqual({ domains, defaultOrigin: SITE, languageTags: null });
    expect(calls).toBe(0);
  });

  it("turns off when the setting is absent or the fetch fails", async () => {
    expect(
      await createLocaleUrlsResolver(ctx({ locales: LOCALES }), async () => ({}))()
    ).toEqual({ domains: null, defaultOrigin: "", languageTags: null });
    expect(
      await createLocaleUrlsResolver(ctx({ locales: LOCALES }), async () => {
        throw new Error("down");
      })()
    ).toEqual({ domains: null, defaultOrigin: "", languageTags: null });
  });
});
