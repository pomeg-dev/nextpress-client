// Server-only. Registers the site's blocks: the generated theme registry plus a
// hand-written core-block override. Only modules that render blocks import
// this (the catch-all page and the preview binding), so Next attaches the
// "use client" theme blocks to those routes, not to the root layout and every
// route as it would if nextpress.config.ts imported the registry.
import { nextpress } from "@/nextpress.config";
import { blocks } from "./blocks.registry.generated";

export const { BlockParser, BlockRenderer } = nextpress.blocks.register({
  ...blocks,
  "core/quote": () => import("@/blocks/quote"),
});
