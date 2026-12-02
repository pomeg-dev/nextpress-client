// Pins hreflang and language-tag output for sites that don't opt into
// `locales.tagsFromWordPress`. Must keep passing unchanged.

import { describe, expect, it } from "vitest";
import { buildMetadata } from "../src/page/metadata";
import { hreflangCodes, localeTag } from "../src/i18n/locale-tag";
import { generateSettingsKeys } from "../src/i18n/settings-keys";

const WP = "https://wp.example.com/site";
const SITE = "https://example.com";

// Some slugs mapped explicitly, the rest falling back to the slug.
const LOCALES = {
  default: "xx-intl",
  available: ["xx-intl", "en", "eu", "fr", "de"],
  tags: { "xx-intl": "en", eu: "en" },
  hreflang: { en: "en-GB", eu: false as const },
};

const post = {
  language: "fr",
  yoastHeadJSON: { title: "t", canonical: `${WP}/fr/x/` },
  translations: { "xx-intl": "/x/", en: "/en/x/", eu: "/eu/x/", fr: "/fr/x/", de: "/de/x/" },
};

const EXPECTED = {
  en: `${SITE}/x/`,
  "x-default": `${SITE}/x/`,
  "en-GB": `${SITE}/en/x/`,
  fr: `${SITE}/fr/x/`,
  de: `${SITE}/de/x/`,
};

describe("tags without tagsFromWordPress", () => {
  it("emits config codes and slug fallbacks", () => {
    const m = buildMetadata({ post, apiUrl: WP, frontendUrl: SITE, path: "fr/x", locales: LOCALES });
    expect(m.alternates?.languages).toEqual(EXPECTED);
  });

  it("resolves localeTag and hreflangCodes from config, then the slug", () => {
    expect(localeTag("xx-intl", LOCALES)).toBe("en");
    expect(localeTag("fr", LOCALES)).toBe("fr");
    expect(hreflangCodes("en", LOCALES)).toEqual(["en-GB"]);
    expect(hreflangCodes("eu", LOCALES)).toEqual([]);
    expect(hreflangCodes("de", LOCALES)).toEqual(["de"]);
    expect(localeTag("ie", null)).toBe("ie");
  });

  it("does not request the languages setting", () => {
    expect(generateSettingsKeys({ apiUrl: "x", locales: LOCALES } as any)).not.toContain(
      "languages"
    );
  });
});
