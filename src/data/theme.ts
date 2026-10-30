import { cache } from "./cache";
import type { NextpressContext } from "../config";
import { NextpressFetchError } from "./posts";

export function createThemeApi(ctx: NextpressContext) {
  const { apiUrl } = ctx;

  async function _getBlockTheme() {
    const url = `${apiUrl}/wp-json/nextpress/block_theme`;

    const response = await fetch(url, {
      method: "GET",
      next: { tags: ["block_theme"], revalidate: 604800 },
    });

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    return response.json();
  }

  // React cache() deduplicates calls within a single request.
  return { getBlockTheme: cache(_getBlockTheme) };
}
