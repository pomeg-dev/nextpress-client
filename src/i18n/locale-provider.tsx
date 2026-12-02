"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { localeTag, tagsFromLanguages, withLanguageTags } from "./locale-tag";
import { localizeUrl, parseLocaleDomains, type LocaleDomains } from "./localize-url";

export const LocaleContext = createContext<{
  /** The active Polylang slug, from the URL's first segment (e.g. `"fr"`). */
  locale: string;
  setLocale: (locale: string) => void;
  /** The slug's language tag (`locales.tags`), for `Intl` formatting and `lang`. */
  tag: string;
  /** Per-locale domain map, or `null` when the feature is off. */
  domains: LocaleDomains | null;
  /** The default origin, for links back from a mapped domain ("" when unknown). */
  defaultOrigin: string;
}>({
  locale: "en",
  setLocale: () => {},
  tag: "en",
  domains: null,
  defaultOrigin: "",
});

export const useLocaleContext = () => useContext(LocaleContext);

/**
 * A function that moves a site URL to the origin serving it, for the current
 * locale (see `localizeUrl`). Returns its input unchanged when the provider has
 * no domain map. Pass WordPress URLs through `linkFilter` first.
 */
export function useLocalizeUrl(): (url: string) => string {
  const { domains, defaultOrigin, locale } = useLocaleContext();
  return useCallback(
    (url: string) => localizeUrl(url, { domains, defaultOrigin, language: locale }),
    [domains, defaultOrigin, locale]
  );
}

type LocalesConfig = {
  default: string;
  available: string[];
  tags?: Record<string, string>;
  domains?: Record<string, string>;
};

/**
 * Detect the active locale: the slug whose mapped origin is `origin` (per-locale
 * domains, where the path carries no slug), else the pathname's first segment.
 */
export function detectLocale(
  pathname: string,
  locales: LocalesConfig,
  origin?: string,
  domains?: LocaleDomains | null
): string {
  if (origin && domains) {
    for (const [slug, mapped] of Object.entries(domains)) {
      if (mapped === origin) return slug;
    }
  }
  const first = pathname.split("/").filter(Boolean)[0];
  if (first && locales.available.includes(first)) return first;
  return locales.default;
}

function HtmlLangUpdater() {
  const { tag } = useLocaleContext();
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = tag;
    }
  }, [tag]);
  return null;
}

/**
 * Locale provider driven by `config.locales` and consumer-supplied `messages`.
 *
 * The package never hardcodes a locale list or bundles translations (design
 * rules 7 & 9): the consumer passes `locales` (from `config.locales`) and a
 * `messages` map of its own translation JSON. Detection re-syncs on every client
 * navigation (keyed on `usePathname`), so the locale is never stale after the
 * language switcher changes the route.
 *
 * The locale follows the URL whether or not `messages` has that language: a
 * site can serve `/fr` before it has `fr.json`. Only the messages fall back
 * (to the default language's), so links and date formatting stay correct.
 *
 * Per-locale domains (all optional): pass `domains` (the WordPress
 * `locale_domains` setting, or set `locales.domains`) and `defaultOrigin` (the
 * frontend URL). The locale is then also detected from the host, and client
 * components can localize links with `useLocalizeUrl()`. `initialLocale` (e.g.
 * the page's `post.language`, from the server) sets the first render's locale,
 * avoiding a flash of the default language before detection runs.
 *
 * `languages` (optional): the WordPress `languages` setting. Each Polylang
 * language's locale fills in `tags` for slugs without an explicit entry, so
 * `<html lang>` and `Intl` get a real code instead of the slug.
 */
export function LocaleProvider({
  children,
  messages,
  locales = { default: "en", available: ["en"] },
  timeZone = "UTC",
  domains,
  defaultOrigin = "",
  initialLocale,
  languages,
}: {
  children: React.ReactNode;
  messages: Record<string, Record<string, unknown>>;
  locales?: LocalesConfig;
  timeZone?: string;
  /** Per-locale domain map (object or JSON string); overrides `locales.domains`. */
  domains?: unknown;
  /** The default origin (frontend URL), for links back from a mapped domain. */
  defaultOrigin?: string;
  /** Locale for the first render, before client-side detection. */
  initialLocale?: string;
  /** The WordPress `languages` setting, to fill in `tags` (explicit tags win). */
  languages?: unknown;
}) {
  const pathname = usePathname();
  const [locale, setLocale] = useState(initialLocale ?? locales.default);
  const rawDomains = domains ?? locales.domains;
  const parsedDomains = useMemo(
    () => parseLocaleDomains(rawDomains, "LocaleProvider"),
    // Compare by value: a server-passed object is a new reference each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(rawDomains ?? null)]
  );

  useEffect(() => {
    const origin = parsedDomains ? window.location.origin : undefined;
    setLocale(detectLocale(pathname ?? "/", locales, origin, parsedDomains));
    // Re-run on every navigation so the locale follows the route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const activeMessages = messages[locale] ?? messages[locales.default] ?? {};
  const effectiveLocales = useMemo(
    () => (languages ? withLanguageTags(locales, tagsFromLanguages(languages)) : locales),
    // Compare by value, as for `domains`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locales, JSON.stringify(languages ?? null)]
  );
  const tag = localeTag(locale, effectiveLocales);

  return (
    <LocaleContext.Provider
      value={{
        locale,
        setLocale,
        tag,
        domains: parsedDomains,
        defaultOrigin: defaultOrigin.replace(/\/+$/, ""),
      }}
    >
      <HtmlLangUpdater />
      <NextIntlClientProvider locale={tag} messages={activeMessages} timeZone={timeZone}>
        {children}
      </NextIntlClientProvider>
    </LocaleContext.Provider>
  );
}
