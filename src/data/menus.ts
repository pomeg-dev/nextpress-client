import type { NextpressContext } from "../config";
import { NextpressFetchError } from "./posts";

export type Menu = {
  id: number;
  name: string;
  slug: string;
  items: MenuItem[];
};

export type MenuItem = {
  id: number;
  title: string;
  url: string;
  menu_order: number;
  parent: number;
};

const cacheControl: RequestCache = "force-cache";

export function createMenusApi(ctx: NextpressContext) {
  const { apiUrl } = ctx;

  async function getAllMenus(): Promise<Menu[]> {
    const url = `${apiUrl}/wp-json/nextpress/menus`;

    const response = await fetch(url, {
      method: "GET",
      next: { tags: ["menus"] },
      cache: cacheControl,
    });

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    return response.json();
  }

  async function getMenuByLocation(location: string): Promise<Menu> {
    const url = `${apiUrl}/wp-json/nextpress/menus/${encodeURIComponent(location)}`;

    const response = await fetch(url, {
      method: "GET",
      next: { tags: ["menu"] },
      cache: cacheControl,
    });

    if (!response.ok) {
      throw new NextpressFetchError(`HTTP error! status: ${response.status}`, response.status);
    }

    return response.json();
  }

  return { getAllMenus, getMenuByLocation };
}
