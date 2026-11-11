import React from "react";
import type { NextpressContext } from "../config";
import type { Block } from "../types";
import { BlockParser as BaseBlockParser, warmRegistry } from "./block-parser";
import { coreBlocks } from "./core";
import { setActiveRegistry } from "./registry-store";
import type { BlockRegistry, ParserContext } from "./types";

export type {
  BlockRegistry,
  BlockLoader,
  BlockModule,
  BlockComponent,
  BlockComponentProps,
  ParserContext,
} from "./types";
export { coreBlocks } from "./core";
export { Fallback } from "./fallback";

/**
 * Props for the bound `BlockParser` a consumer renders at the top of a page.
 * The registry and API URL are baked in from config; the consumer passes the
 * page's blocks and (optionally) the locale for this render.
 */
export interface NextpressBlockParserProps {
  blocks?: Block[] | null;
  /** Locale for this page, threaded to every block (design rule 9). */
  language?: string;
}

export interface NextpressBlockRendererProps {
  block?: Block | null;
  /** Locale for this block, threaded down (design rule 9). */
  language?: string;
}

export interface NextpressBlocks {
  /**
   * The page-level block parser, with the merged registry and API URL bound.
   *
   * ```tsx
   * <nextpress.blocks.BlockParser blocks={page.blocks} language={locale} />
   * ```
   */
  BlockParser: React.FC<NextpressBlockParserProps>;
  /**
   * Render a single block through the bound parser. Convenience for brand
   * components that place one inner block at a time.
   */
  BlockRenderer: React.FC<NextpressBlockRendererProps>;
  /** The merged registry (core defaults with consumer entries layered over). */
  registry: BlockRegistry;
  /**
   * Pre-load block components so they're cached before first render. With no
   * argument it warms `config.cacheWarmer.blocks`; pass an explicit list to
   * override. Failures are swallowed (a missing block simply isn't warmed).
   */
  warm: (blockNames?: string[]) => Promise<void>;
}

/**
 * Build the blocks module: merge the consumer's registry over the core
 * defaults, and return a `BlockParser` bound to that registry and the API URL.
 * No `fs`, no `process.cwd()` (design rule 5) — resolution is pure registry
 * lookup.
 */
export function createBlocks(ctx: NextpressContext): NextpressBlocks {
  // Consumer entries win over core defaults for the same key (design rule 6).
  const registry: BlockRegistry = { ...coreBlocks, ...(ctx.blocks ?? {}) };

  // Register the merged registry in the server-only store. It is NOT threaded
  // through the `parser` prop: that prop is serialized into every block
  // component (including "use client" blocks), and the registry holds loader
  // functions that cannot cross the server/client boundary. The parser reads it
  // back from the store at render time (see registry-store.ts).
  setActiveRegistry(registry);

  const BlockParser: React.FC<NextpressBlockParserProps> = ({ blocks, language }) => {
    const parser: ParserContext = {
      apiUrl: ctx.apiUrl,
      language: language ?? ctx.locales?.default,
      coreBlocks: ctx.coreBlocks,
    };
    return React.createElement(BaseBlockParser, { blocks, parser });
  };

  const BlockRenderer: React.FC<NextpressBlockRendererProps> = ({ block, language }) =>
    React.createElement(BlockParser, { blocks: block ? [block] : null, language });

  const warm = (blockNames?: string[]) =>
    warmRegistry(registry, blockNames ?? ctx.cacheWarmer?.blocks ?? []);

  return { BlockParser, BlockRenderer, registry, warm };
}
