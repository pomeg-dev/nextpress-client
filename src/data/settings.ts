import { cache } from "./cache";
import type { NextpressContext } from "../config";
import { NextpressFetchError } from "./posts";

export function createSettingsApi(ctx: NextpressContext) {
  const { apiUrl, settingsKeys } = ctx;

  async function _getSettings(keys?: string[]) {
    let url = `${apiUrl}/wp-json/nextpress/settings`;
    const tags: string[] = [];

    if (keys && keys.length > 0) {
      keys.forEach((key) => {
        // Tag keys we know about. Until the i18n module populates `settingsKeys`
        // from `config.locales`, that list may be empty — in which case every
        // requested key is tagged.
        if (settingsKeys.length === 0 || settingsKeys.includes(key)) {
          tags.push(key);
        }
      });

      const keysParam = keys.join(",");
      url += `?keys=${encodeURIComponent(keysParam)}`;
    }

    const response = await fetch(url, {
      method: "GET",
      next: { tags, revalidate: 604800 },
    });

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    return response.json();
  }

  // React cache() deduplicates calls within a single request.
  return { getSettings: cache(_getSettings) };
}
