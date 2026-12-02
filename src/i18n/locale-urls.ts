import { cache } from "../data/cache";
import type { NextpressContext } from "../config";
import { stripTrailingSlash } from "../utils/url";
import { resolveLocaleDomains, type LocaleDomains } from "./localize-url";
import { tagsFromLanguages } from "./locale-tag";
import { LANGUAGES_KEY, LOCALE_DOMAINS_KEY } from "./settings-keys";

type GetSettings = (keys: string[]) => Promise<any>;

export interface LocaleUrls {
  /** The map in effect, or `null` when the feature is off. */
  domains: LocaleDomains | null;
  /** The default origin (`frontendUrl`), "" when unknown or the map is off. */
  defaultOrigin: string;
  /**
   * Language tags from the WordPress `languages` setting, when
   * `locales.tagsFromWordPress` is on and WordPress sends any; else `null`.
   */
  languageTags: Record<string, string> | null;
}

const OFF: LocaleUrls = { domains: null, defaultOrigin: "", languageTags: null };

/**
 * Resolve the per-locale settings once per request: the domain map, the
 * default origin and (opt-in) WordPress language tags. Single-language sites
 * (no `config.locales`) never fetch anything. Settings are only fetched for the
 * values config doesn't supply, in one call, and a fetch failure turns both
 * features off rather than failing the render.
 */
export function createLocaleUrlsResolver(
  ctx: NextpressContext,
  getSettings?: GetSettings
): () => Promise<LocaleUrls> {
  return cache(async (): Promise<LocaleUrls> => {
    if (!ctx.locales) return OFF;

    const configDomains = ctx.locales.domains;
    const wantTags = !!ctx.locales.tagsFromWordPress;
    const keys: string[] = [];
    if (configDomains === undefined) keys.push(LOCALE_DOMAINS_KEY);
    if (!ctx.frontendUrl) keys.push("frontend_url");
    if (wantTags) keys.push(LANGUAGES_KEY);

    let settings: any = {};
    if (keys.length > 0 && getSettings) {
      try {
        settings = (await getSettings(keys)) ?? {};
      } catch {
        return OFF;
      }
    }

    let languageTags: Record<string, string> | null = null;
    if (wantTags) {
      const tags = tagsFromLanguages(settings[LANGUAGES_KEY]);
      if (Object.keys(tags).length > 0) languageTags = tags;
    }

    const domains = resolveLocaleDomains(configDomains, settings[LOCALE_DOMAINS_KEY]);
    if (!domains) return { ...OFF, languageTags };

    const defaultOrigin =
      ctx.frontendUrl || stripTrailingSlash(String(settings.frontend_url ?? "").trim());
    return { domains, defaultOrigin, languageTags };
  });
}
