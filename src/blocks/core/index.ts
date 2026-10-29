import type { BlockRegistry } from "../types";

/**
 * Core WordPress blocks shipped as lazy-loaded defaults (design rule 6). Keyed
 * by the WordPress block name. Each entry is a dynamic import so blocks stay
 * code-split, matching the old parser's per-component lazy loading.
 *
 * A consumer overrides any of these by putting the same key in its own
 * registry (`config.blocks`) — the package merges consumer entries over these.
 */
export const coreBlocks: BlockRegistry = {
  "core/block": () => import("./block"),
  "core/group": () => import("./group"),
  "core/columns": () => import("./columns"),
  "core/column": () => import("./column"),
  "core/button": () => import("./button"),
  "core/buttons": () => import("./buttons"),
  "core/paragraph": () => import("./paragraph"),
  "core/heading": () => import("./heading"),
  "core/code": () => import("./code"),
  "core/embed": () => import("./embed"),
  "core/image": () => import("./image"),
  "core/quote": () => import("./quote"),
  "core/html": () => import("./html"),
};
