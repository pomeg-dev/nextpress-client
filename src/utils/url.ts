/**
 * URL helpers. Merged from the three sources (RECONCILIATION §2 utils/url):
 * 25's trailing-slash normalisation before stripping, and 26's
 * `string | URL` support plus `stripTrailingSlash`.
 *
 * Design rule 3: no `process.env` reads. `linkFilter` takes the API URL
 * explicitly (threaded from `ctx.apiUrl` via the block parser), so a missing
 * URL means "don't rewrite", never a silent env fallback.
 */

import { localizeUrl, type LocalizeUrlOptions } from "../i18n/localize-url";

type urlString = string;

export function getLastPath(urlString: urlString): string {
  // if is not a valid url string
  if (urlString.includes("http") === false)
    urlString = "https://www.website.com/" + urlString;
  const url = new URL(urlString);
  const path = url.pathname.split("/");
  if (path[path.length - 1] === "/") path.pop();
  if (path[path.length - 1] === "") path.pop();
  return "/" + path[path.length - 1];
}

export function stripTrailingSlash(path: string): string {
  if (!path || path === "/") return path;
  return path.endsWith("/") ? path.slice(0, -1) : path;
}

/**
 * Resolve the public frontend URL at request time. Explicit `config.frontendUrl`
 * wins; otherwise fall back to the WordPress `frontend_url` setting — the single
 * source of truth a client can edit without a redeploy, so a dedicated
 * `NEXT_PUBLIC_FRONTEND_URL` env var isn't needed. Returns "" when neither is
 * set; callers that require it throw with their own message. The settings fetch
 * is cached, so calling this per request is cheap.
 */
const warnedMissingFrontendUrl = new Set<string>();

/**
 * Warn once per call site that no frontend URL resolved — `config.frontendUrl`
 * and the WordPress `frontend_url` setting are both empty (typical of a local or
 * staging WordPress). Callers degrade gracefully instead of failing the request.
 */
export function warnMissingFrontendUrl(where: string, consequence: string): void {
  if (warnedMissingFrontendUrl.has(where)) return;
  warnedMissingFrontendUrl.add(where);
  console.warn(
    `[nextpress] ${where}: no frontend URL — \`config.frontendUrl\` and the WordPress \`frontend_url\` setting are both empty. ${consequence} Set \`frontend_url\` in WordPress to fix.`
  );
}

export async function resolveFrontendUrl(
  configFrontendUrl: string | undefined,
  getSettings?: (keys: string[]) => Promise<any>
): Promise<string> {
  if (configFrontendUrl) return configFrontendUrl;
  if (!getSettings) return "";
  try {
    const settings = await getSettings(["frontend_url"]);
    const raw = settings?.frontend_url;
    return raw ? stripTrailingSlash(String(raw).trim()) : "";
  } catch {
    return "";
  }
}

export function getBaseURL(url: string): string {
  const urlObj = new URL(url);
  return `${urlObj.protocol}//${urlObj.host}/`;
}

/**
 * Rewrite a WordPress URL to a site-relative path by stripping the API base.
 * Run on every link (nav menus, inline content) so CMS links resolve against
 * the Next.js site instead of the headless WordPress origin.
 *
 * Document links (`.pdf`, `.doc`, `.docx`) are returned untouched.
 *
 * @param linkUrl The URL to filter. `undefined` yields `"#"`.
 * @param apiUrl  The WordPress base URL to strip. Omit to skip rewriting.
 * @param options Per-locale domains (see `localizeUrl`): with a map, links are
 *                moved to the origin that serves them. Omit for today's output.
 */
export function linkFilter(
  linkUrl: string | URL | undefined,
  apiUrl?: string,
  options?: LocalizeUrlOptions
): string {
  if (!linkUrl) return "#";

  const linkUrlString = typeof linkUrl === "string" ? linkUrl : linkUrl.toString();
  if (linkUrlString.includes(".pdf")) return linkUrlString;
  if (linkUrlString.includes(".doc")) return linkUrlString;
  if (linkUrlString.includes(".docx")) return linkUrlString;

  let newLinkUrl = linkUrlString;

  if (apiUrl) {
    // Strip any trailing slash from the API URL first (25's fix). Otherwise
    // removing ".../trevanti/" from ".../trevanti/about/" also eats the
    // separator slash before "about", leaving a relative "about/" href that
    // accumulates onto the current path instead of navigating to "/about/".
    const normalizedApiUrl = apiUrl.replace(/\/+$/, "");
    newLinkUrl = linkUrlString.replace(normalizedApiUrl, "");
  }

  // 26: normalise the result's trailing slash.
  const filtered = stripTrailingSlash(newLinkUrl);
  return options?.domains ? localizeUrl(filtered, options) : filtered;
}
