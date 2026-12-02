import { cache } from "../data/cache";
import type { NextpressContext } from "../config";
import { stripTrailingSlash } from "../utils/url";
import { resolveLocaleDomains, type LocaleDomains } from "./localize-url";
import { LOCALE_DOMAINS_KEY } from "./settings-keys";

type GetSettings = (keys: string[]) => Promise<any>;

export interface LocaleUrls {
  /** The map in effect, or `null` when the feature is off. */
  domains: LocaleDomains | null;
  /** The default origin (`frontendUrl`), "" when unknown or the map is off. */
  defaultOrigin: string;
}

const OFF: LocaleUrls = { domains: null, defaultOrigin: "" };

/**
 * Resolve the per-locale domain map and the default origin once per request.
 * Single-language sites (no `config.locales`) never fetch anything. Settings
 * are only fetched for the values config doesn't supply, and a fetch failure
 * turns the feature off rather than failing the render.
 */
export function createLocaleUrlsResolver(
  ctx: NextpressContext,
  getSettings?: GetSettings
): () => Promise<LocaleUrls> {
  return cache(async (): Promise<LocaleUrls> => {
    if (!ctx.locales) return OFF;

    const configDomains = ctx.locales.domains;
    const keys: string[] = [];
    if (configDomains === undefined) keys.push(LOCALE_DOMAINS_KEY);
    if (!ctx.frontendUrl) keys.push("frontend_url");

    let settings: any = {};
    if (keys.length > 0 && getSettings) {
      try {
        settings = (await getSettings(keys)) ?? {};
      } catch {
        return OFF;
      }
    }

    const domains = resolveLocaleDomains(configDomains, settings[LOCALE_DOMAINS_KEY]);
    if (!domains) return OFF;

    const defaultOrigin =
      ctx.frontendUrl || stripTrailingSlash(String(settings.frontend_url ?? "").trim());
    return { domains, defaultOrigin };
  });
}
