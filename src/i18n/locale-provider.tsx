"use client";

import { createContext, useContext, useState, useEffect } from "react";
import { usePathname } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";

export const LocaleContext = createContext<{
  locale: string;
  setLocale: (locale: string) => void;
}>({
  locale: "en",
  setLocale: () => {},
});

export const useLocaleContext = () => useContext(LocaleContext);

type LocalesConfig = {
  default: string;
  available: string[];
};

/** Detect the active locale from the pathname's first segment. */
function detectLocale(pathname: string, locales: LocalesConfig): string {
  const first = pathname.split("/").filter(Boolean)[0];
  if (first && locales.available.includes(first)) return first;
  return locales.default;
}

function HtmlLangUpdater() {
  const { locale } = useLocaleContext();
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);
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
    const detected = detectLocale(pathname ?? "/", locales);
    setLocale(messages[detected] ? detected : locales.default);
    // Re-run on every navigation so the locale follows the route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const activeMessages = messages[locale] ?? messages[locales.default];

  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>
      <HtmlLangUpdater />
      <NextIntlClientProvider locale={locale} messages={activeMessages} timeZone={timeZone}>
        {children}
      </NextIntlClientProvider>
    </LocaleContext.Provider>
  );
}
