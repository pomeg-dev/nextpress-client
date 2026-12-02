// Per-locale domains: one Polylang language served from its own origin
// (`https://example.ie/x/`) instead of a prefix on the default origin
// (`https://example.com/ie/x/`). The consumer's next.config owns the routing;
// these helpers make every URL the package outputs agree with it.
//
// Pure functions only: no fetch, no config, no env. Server code passes the map
// resolved from config or the WP `locale_domains` setting; client components
// get it from the locale provider. With no map, every helper returns its input
// unchanged.

/** Polylang slug → origin (`https://host[:port]`, no trailing slash). */
export type LocaleDomains = Record<string, string>;

const warned = new Set<string>();

function warnInvalid(where: string, reason: string): void {
  if (warned.has(where)) return;
  warned.add(where);
  console.warn(
    `[nextpress] ${where}: ignoring locale domains (${reason}). Expected { "<slug>": "https://host" }.`
  );
}

function normalizeOrigin(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim().replace(/\/+$/, "");
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password || url.search || url.hash) return null;
  if (url.pathname !== "/" && url.pathname !== "") return null;
  return url.origin;
}

/**
 * Validate and normalise a locale domain map from config or the WP setting
 * (a decoded object or a JSON string). Missing or empty means off and returns
 * `null` silently. Anything malformed warns once (per `where`) and returns
 * `null`: the whole map is ignored, never partly applied. Slugs are not checked
 * against any locale list.
 */
export function parseLocaleDomains(raw: unknown, where = "locales.domains"): LocaleDomains | null {
  if (raw === undefined || raw === null || raw === "" || raw === false) return null;

  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      warnInvalid(where, "not valid JSON");
      return null;
    }
  }

  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    warnInvalid(where, "not an object");
    return null;
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return null;

  const domains: LocaleDomains = {};
  for (const [slug, origin] of entries) {
    const normalized = normalizeOrigin(origin);
    if (!slug.trim() || !normalized) {
      warnInvalid(where, `invalid entry for "${slug}"`);
      return null;
    }
    domains[slug.trim()] = normalized;
  }
  return domains;
}

/**
 * The map in effect: `config.locales.domains` when set (even if invalid, so a
 * bad override never silently falls back to WordPress), else the WP setting.
 */
export function resolveLocaleDomains(
  configDomains: unknown,
  settingValue: unknown
): LocaleDomains | null {
  return configDomains !== undefined
    ? parseLocaleDomains(configDomains, "locales.domains")
    : parseLocaleDomains(settingValue, "locale_domains setting");
}

/** True when `path` (starting with `/`) is `/<slug>` or starts with `/<slug>/`, `?` or `#`. */
function slugOfPath(path: string, domains: LocaleDomains): string | null {
  const first = path.slice(1).split(/[/?#]/)[0];
  return first && Object.prototype.hasOwnProperty.call(domains, first) ? first : null;
}

/** `/<slug>/rest` → `<origin>/rest`. `/<slug>` → `<origin>`. */
function mapToOrigin(path: string, slug: string, origin: string): string {
  const rest = path.slice(slug.length + 1);
  if (!rest) return origin;
  return rest.startsWith("/") ? origin + rest : `${origin}/${rest}`;
}

function startsWithOrigin(url: string, origin: string): boolean {
  if (!url.startsWith(origin)) return false;
  const next = url.charAt(origin.length);
  return next === "" || next === "/" || next === "?" || next === "#";
}

export interface LocalizeUrlOptions {
  /** The parsed map (see `parseLocaleDomains`). No map → input unchanged. */
  domains?: LocaleDomains | null;
  /** The default origin (`frontendUrl`), for absolute links back from a mapped domain. */
  defaultOrigin?: string;
  /** The current page's Polylang slug. */
  language?: string;
}

/**
 * Make a site URL point at the origin that serves it.
 *
 * - A path (or default-origin URL) under a mapped slug becomes absolute on that
 *   slug's origin, without the slug: `/ie/x/` → `https://example.ie/x/`.
 * - On a page whose language is mapped, other site paths become absolute on the
 *   default origin, since the mapped host rewrites every path under the slug:
 *   `/privacy/` → `https://example.com/privacy/`.
 * - Everything else is returned unchanged: foreign URLs, URLs already on a
 *   mapped origin, fragments, `mailto:`/`tel:` and other schemes, relative paths
 *   without a leading slash, and any input when there is no map.
 */
export function localizeUrl(input: string, options: LocalizeUrlOptions = {}): string {
  const { domains, language } = options;
  if (!domains || !input) return input;
  const defaultOrigin = options.defaultOrigin?.replace(/\/+$/, "") ?? "";

  let path: string;
  let wasAbsolute = false;
  if (input.startsWith("/") && !input.startsWith("//")) {
    path = input;
  } else if (defaultOrigin && startsWithOrigin(input, defaultOrigin)) {
    path = input.slice(defaultOrigin.length) || "/";
    wasAbsolute = true;
  } else {
    return input;
  }

  const slug = slugOfPath(path, domains);
  if (slug) return mapToOrigin(path, slug, domains[slug]);

  const onMappedPage = !!language && Object.prototype.hasOwnProperty.call(domains, language);
  if (onMappedPage && !wasAbsolute && defaultOrigin) return defaultOrigin + path;

  return input;
}

/** The origin serving `language`: its mapped origin, else `defaultOrigin`. */
export function originForLanguage(
  language: string | undefined,
  domains: LocaleDomains | null | undefined,
  defaultOrigin: string
): string {
  if (language && domains && Object.prototype.hasOwnProperty.call(domains, language)) {
    return domains[language];
  }
  return defaultOrigin;
}

/**
 * The mapped slug whose origin serves `host` (a `Host` / `x-forwarded-host`
 * value, possibly comma-separated), else `null`.
 */
export function slugForHost(
  host: string | null | undefined,
  domains: LocaleDomains | null | undefined
): string | null {
  if (!host || !domains) return null;
  const requestHost = host.split(",")[0].trim().toLowerCase();
  for (const [slug, origin] of Object.entries(domains)) {
    if (new URL(origin).host === requestHost) return slug;
  }
  return null;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Rewrite every `<defaultOrigin>/<slug>` URL inside a text blob (serialized
 * JSON-LD, sitemap XML) to that slug's origin. No map → unchanged.
 */
export function localizeUrlsInText(
  text: string,
  domains: LocaleDomains | null | undefined,
  defaultOrigin: string
): string {
  if (!domains || !defaultOrigin) return text;
  let updated = text;
  const base = escapeRegExp(defaultOrigin.replace(/\/+$/, ""));
  for (const [slug, origin] of Object.entries(domains)) {
    updated = updated.replace(
      new RegExp(`${base}/${escapeRegExp(slug)}(?=[/"?#<\\s]|$)`, "g"),
      origin
    );
  }
  return updated;
}

/**
 * Map the `url` of each Polylang language (`settings.languages`, as the plugin
 * sends it) for a language switcher. Pass the WP-home-based URLs through
 * `linkFilter` first if they still carry the API URL. Not applied automatically.
 */
export function localizeLanguages<T extends { url?: string }>(
  languages: T[],
  domains: LocaleDomains | null | undefined,
  defaultOrigin?: string
): T[] {
  if (!domains || !Array.isArray(languages)) return languages;
  return languages.map((lang) =>
    typeof lang?.url === "string"
      ? { ...lang, url: localizeUrl(lang.url, { domains, defaultOrigin }) }
      : lang
  );
}
