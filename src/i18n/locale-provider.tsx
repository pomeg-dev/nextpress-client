"use client";

import { createContext, useContext, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { localeTag } from "./locale-tag";

export const LocaleContext = createContext<{
  /** The active Polylang slug, from the URL's first segment (e.g. `"fr"`). */
  locale: string;
  setLocale: (locale: string) => void;
  /** The slug's language tag (`locales.tags`), for `Intl` formatting and `lang`. */
  tag: string;
}>({
  locale: "en",
  setLocale: () => {},
  tag: "en",
});

export const useLocaleContext = () => useContext(LocaleContext);

type LocalesConfig = {
  default: string;
  available: string[];
  tags?: Record<string, string>;
};

/** Detect the active locale from the pathname's first segment. */
export function detectLocale(pathname: string, locales: LocalesConfig): string {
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
 */
export function LocaleProvider({
  children,
  messages,
  locales = { default: "en", available: ["en"] },
  timeZone = "UTC",
}: {
  children: React.ReactNode;
  messages: Record<string, Record<string, unknown>>;
  locales?: LocalesConfig;
  timeZone?: string;
}) {
  const pathname = usePathname();
  const [locale, setLocale] = useState(locales.default);

  useEffect(() => {
    setLocale(detectLocale(pathname ?? "/", locales));
    // Re-run on every navigation so the locale follows the route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const activeMessages = messages[locale] ?? messages[locales.default] ?? {};
  const tag = localeTag(locale, locales);

  return (
    <LocaleContext.Provider value={{ locale, setLocale, tag }}>
      <HtmlLangUpdater />
      <NextIntlClientProvider locale={tag} messages={activeMessages} timeZone={timeZone}>
        {children}
      </NextIntlClientProvider>
    </LocaleContext.Provider>
  );
}
