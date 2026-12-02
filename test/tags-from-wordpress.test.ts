import { describe, expect, it } from "vitest";
import {
  hreflangCodes,
  localeTag,
  normalizeLocaleCode,
  tagsFromLanguages,
  withLanguageTags,
} from "../src/i18n/locale-tag";
import { generateSettingsKeys } from "../src/i18n/settings-keys";
import { createLocaleUrlsResolver } from "../src/i18n/locale-urls";
import { buildMetadata } from "../src/page/metadata";

const WP = "https://wp.example.com/site";
const SITE = "https://example.com";

const LANGUAGES = {
  en: { locale: "en-GB", default_language: true },
  ie: { locale: "en_IE", default_language: false },
  xx: { locale: "fil", default_language: false },
  yy: { name: "no locale" },
};

describe("normalizeLocaleCode", () => {
  it("normalises Polylang locales to language(-region)", () => {
    expect(normalizeLocaleCode("en_GB")).toBe("en-GB");
    expect(normalizeLocaleCode("en-gb")).toBe("en-GB");
    expect(normalizeLocaleCode(" EN_ie ")).toBe("en-IE");
    expect(normalizeLocaleCode("de_DE_formal")).toBe("de-DE");
    expect(normalizeLocaleCode("fr")).toBe("fr");
  });

  it("rejects codes Google doesn't accept", () => {
    for (const raw of ["fil", "en_150", "zh_Hans", "e", "", null, undefined, 3]) {
      expect(normalizeLocaleCode(raw)).toBeNull();
    }
  });
});

describe("tagsFromLanguages and withLanguageTags", () => {
  it("keeps only valid locales", () => {
    expect(tagsFromLanguages(LANGUAGES)).toEqual({ en: "en-GB", ie: "en-IE" });
    expect(tagsFromLanguages(null)).toEqual({});
    expect(tagsFromLanguages([{ locale: "en_GB" }])).toEqual({});
  });

  it("puts explicit tags first and returns the same object with nothing to add", () => {
    const locales = { default: "en", available: ["en", "ie"], tags: { en: "en" } };
    expect(withLanguageTags(locales, { en: "en-GB", ie: "en-IE" }).tags).toEqual({
      en: "en",
      ie: "en-IE",
    });
    expect(withLanguageTags(locales, null)).toBe(locales);
    expect(withLanguageTags(locales, {})).toBe(locales);
  });

  it("resolves precedence: hreflang, then tags, then WordPress, then the slug", () => {
    const locales = withLanguageTags(
      {
        default: "en",
        available: ["en", "ie", "eu", "zz"],
        tags: { eu: "en" },
        hreflang: { en: "en-GB", eu: false as const },
      },
      { en: "en-US", ie: "en-IE", eu: "eu-ES" }
    );
    expect(hreflangCodes("en", locales)).toEqual(["en-GB"]);
    expect(hreflangCodes("eu", locales)).toEqual([]);
    expect(localeTag("eu", locales)).toBe("en");
    expect(hreflangCodes("ie", locales)).toEqual(["en-IE"]);
    expect(hreflangCodes("zz", locales)).toEqual(["zz"]);
  });
});

describe("resolver and metadata with tagsFromWordPress", () => {
  const LOCALES = { default: "en", available: ["en", "ie"], tagsFromWordPress: true };

  it("adds the languages key only when opted in", () => {
    expect(generateSettingsKeys({ apiUrl: "x", locales: LOCALES } as any)).toContain("languages");
  });

  it("fetches languages in the same settings call", async () => {
    const calls: string[][] = [];
    const resolve = createLocaleUrlsResolver({ apiUrl: WP, locales: LOCALES } as any, async (k) => {
      calls.push(k);
      return { languages: LANGUAGES };
    });
    expect(await resolve()).toEqual({
      domains: null,
      defaultOrigin: "",
      languageTags: { en: "en-GB", ie: "en-IE" },
    });
    expect(calls).toEqual([["locale_domains", "frontend_url", "languages"]]);
  });

  it("returns no tags when WordPress sends none", async () => {
    const resolve = createLocaleUrlsResolver(
      { apiUrl: WP, locales: LOCALES } as any,
      async () => ({})
    );
    expect((await resolve()).languageTags).toBeNull();
  });

  it("emits WordPress codes in hreflang", () => {
    const post = {
      language: "ie",
      yoastHeadJSON: { title: "t", canonical: `${WP}/ie/x/` },
      translations: { en: "/x/", ie: "/ie/x/" },
    };
    const m = buildMetadata({
      post,
      apiUrl: WP,
      frontendUrl: SITE,
      path: "ie/x",
      locales: withLanguageTags(LOCALES, tagsFromLanguages(LANGUAGES)),
    });
    expect(m.alternates?.languages).toEqual({
      "en-GB": `${SITE}/x/`,
      "x-default": `${SITE}/x/`,
      "en-IE": `${SITE}/ie/x/`,
    });
  });
});
