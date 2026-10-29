import type { NextpressContext } from "../config";
import { createPostsApi } from "./posts";
import { createMenusApi } from "./menus";
import { createSettingsApi } from "./settings";
import { createThemeApi } from "./theme";
import { createUserFlowApi } from "./user-flow";

export { NextpressFetchError } from "./posts";
export type { GetPostsParams, DefaultTemplateContent } from "./posts";
export type { Menu, MenuItem } from "./menus";

/** Build the data layer bound to the resolved config context. */
export function createData(ctx: NextpressContext) {
  return {
    ...createPostsApi(ctx),
    ...createMenusApi(ctx),
    ...createSettingsApi(ctx),
    ...createThemeApi(ctx),
    ...createUserFlowApi(ctx),
  };
}

export type NextpressData = ReturnType<typeof createData>;
