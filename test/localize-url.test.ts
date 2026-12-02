import { describe, expect, it, vi } from "vitest";
import {
  parseLocaleDomains,
  resolveLocaleDomains,
  localizeUrl,
  localizeUrlsInText,
  localizeLanguages,
  originForLanguage,
} from "../src/i18n/localize-url";
import { generateSettingsKeys } from "../src/i18n/settings-keys";

const SITE = "https://example.com";
const IE = "https://example.ie";
const domains = { ie: IE };

describe("parseLocaleDomains", () => {
  it("treats missing or empty values as off, silently", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const raw of [undefined, null, "", false, {}, "{}"]) {
      expect(parseLocaleDomains(raw, `t-empty-${String(raw)}`)).toBeNull();
    }
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it("accepts objects and JSON strings and normalises origins", () => {
    expect(parseLocaleDomains({ ie: " https://Example.IE/ " })).toEqual({ ie: IE });
    expect(parseLocaleDomains('{"ie":"https://example.ie"}')).toEqual({ ie: IE });
    expect(parseLocaleDomains({ ie: "http://localhost:3001" })).toEqual({
      ie: "http://localhost:3001",
    });
  });

  it("ignores the whole map on any invalid entry and warns once", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(parseLocaleDomains({ ie: IE, fr: "example.fr" }, "t-bad")).toBeNull();
    expect(parseLocaleDomains({ ie: `${IE}/path` }, "t-bad")).toBeNull();
    expect(parseLocaleDomains({ ie: 3 }, "t-bad")).toBeNull();
    expect(parseLocaleDomains("{not json", "t-bad")).toBeNull();
    expect(parseLocaleDomains(["x"], "t-bad")).toBeNull();
    expect(parseLocaleDomains({ ie: "ftp://example.ie" }, "t-bad")).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("lets config win over the setting, even when config is invalid", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(resolveLocaleDomains(undefined, { ie: IE })).toEqual({ ie: IE });
    expect(resolveLocaleDomains({ fr: "https://example.fr" }, { ie: IE })).toEqual({
      fr: "https://example.fr",
    });
    expect(resolveLocaleDomains({ ie: "nope" }, { ie: IE })).toBeNull();
    warn.mockRestore();
  });
});

describe("localizeUrl", () => {
  it("returns input unchanged without a map", () => {
    for (const input of ["/ie/x/", `${SITE}/ie/x/`, "/x", "#a"]) {
      expect(localizeUrl(input, { defaultOrigin: SITE, language: "ie" })).toBe(input);
      expect(localizeUrl(input, { domains: null, defaultOrigin: SITE })).toBe(input);
    }
  });

  it("moves mapped-slug paths to their origin, without the slug", () => {
    const o = { domains, defaultOrigin: SITE };
    expect(localizeUrl("/ie/x/", o)).toBe(`${IE}/x/`);
    expect(localizeUrl("/ie/x", o)).toBe(`${IE}/x`);
    expect(localizeUrl("/ie/", o)).toBe(`${IE}/`);
    expect(localizeUrl("/ie", o)).toBe(IE);
    expect(localizeUrl("/ie?q=1", o)).toBe(`${IE}/?q=1`);
    expect(localizeUrl(`${SITE}/ie/x/`, o)).toBe(`${IE}/x/`);
    expect(localizeUrl(`${SITE}/ie`, o)).toBe(IE);
  });

  it("does not match slugs that are only a prefix of the segment", () => {
    const o = { domains, defaultOrigin: SITE };
    expect(localizeUrl("/ieland/x", o)).toBe("/ieland/x");
    expect(localizeUrl(`${SITE}/ieland/`, o)).toBe(`${SITE}/ieland/`);
    expect(localizeUrl("https://example.community/ie/x", o)).toBe("https://example.community/ie/x");
  });

  it("leaves other paths relative on unmapped pages", () => {
    expect(localizeUrl("/x/", { domains, defaultOrigin: SITE, language: "en" })).toBe("/x/");
    expect(localizeUrl("/x/", { domains, defaultOrigin: SITE })).toBe("/x/");
  });

  it("makes other paths absolute on the default origin from a mapped page", () => {
    const o = { domains, defaultOrigin: SITE, language: "ie" };
    expect(localizeUrl("/privacy/", o)).toBe(`${SITE}/privacy/`);
    expect(localizeUrl("/", o)).toBe(`${SITE}/`);
    expect(localizeUrl("/ie/x/", o)).toBe(`${IE}/x/`);
    expect(localizeUrl(`${SITE}/privacy/`, o)).toBe(`${SITE}/privacy/`);
    // Without a default origin there is nothing to anchor to.
    expect(localizeUrl("/privacy/", { domains, language: "ie" })).toBe("/privacy/");
  });

  it("leaves non-site URLs alone", () => {
    const o = { domains, defaultOrigin: SITE, language: "ie" };
    for (const input of [
      "#top",
      "?q=1",
      "mailto:a@example.com",
      "tel:+100",
      "javascript:void(0)",
      "//cdn.example.org/a.js",
      "relative/path",
      "https://other.example.org/ie/x",
      `${IE}/x/`,
      "",
    ]) {
      expect(localizeUrl(input, o)).toBe(input);
    }
  });
});

describe("text and helpers", () => {
  it("rewrites default-origin slug URLs inside text", () => {
    const json = JSON.stringify({ a: `${SITE}/ie/x/#webpage`, b: `${SITE}/ie`, c: `${SITE}/x/`, d: `${SITE}/ieland/` });
    expect(JSON.parse(localizeUrlsInText(json, domains, SITE))).toEqual({
      a: `${IE}/x/#webpage`,
      b: IE,
      c: `${SITE}/x/`,
      d: `${SITE}/ieland/`,
    });
    expect(localizeUrlsInText(`<loc>${SITE}/ie/x/</loc>`, domains, SITE)).toBe(`<loc>${IE}/x/</loc>`);
    expect(localizeUrlsInText(json, null, SITE)).toBe(json);
  });

  it("resolves the origin for a language", () => {
    expect(originForLanguage("ie", domains, SITE)).toBe(IE);
    expect(originForLanguage("en", domains, SITE)).toBe(SITE);
    expect(originForLanguage(undefined, domains, SITE)).toBe(SITE);
    expect(originForLanguage("ie", null, SITE)).toBe(SITE);
  });

  it("maps language switcher URLs", () => {
    const langs = [{ slug: "en", url: "/" }, { slug: "ie", url: "/ie/" }];
    expect(localizeLanguages(langs, domains, SITE)).toEqual([
      { slug: "en", url: "/" },
      { slug: "ie", url: `${IE}/` },
    ]);
    expect(localizeLanguages(langs, null, SITE)).toBe(langs);
  });

  it("adds the settings key only for multilingual sites", () => {
    expect(generateSettingsKeys({ apiUrl: "x" } as any)).not.toContain("locale_domains");
    expect(
      generateSettingsKeys({ apiUrl: "x", locales: { default: "en", available: ["en"] } } as any)
    ).toContain("locale_domains");
  });
});
