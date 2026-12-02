import React from "react";
import type { NextpressContext } from "../config";
import type { Block } from "../types";
import { BlockParser as BaseBlockParser, warmRegistry } from "./block-parser";
import { coreBlocks } from "./core";
import { getActiveRegistry, setActiveRegistry } from "./registry-store";
import type { BlockRegistry, ParserContext } from "./types";
import type { LocaleUrls } from "../i18n/locale-urls";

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
  /**
   * The merged registry as of instance creation: core defaults plus the
   * deprecated `config.blocks`. Blocks passed to `register` are not in it.
   */
  registry: BlockRegistry;
  /**
   * Register the site's block registry (theme blocks and core overrides),
   * merged over the core defaults, and return the bound parser. Call it from
   * a server-only module that only block-rendering routes import
   * (`src/nextpress.blocks.ts`), never from `nextpress.config.ts`: Next attaches
   * every `"use client"` block a module reaches to each route that imports that
   * module, and the root layout imports `nextpress.config.ts`.
   *
   * ```ts
   * // src/nextpress.blocks.ts
   * import { nextpress } from "@/nextpress.config";
   * import { blocks } from "./blocks.registry.generated";
   * export const { BlockParser, BlockRenderer } = nextpress.blocks.register(blocks);
   * ```
   */
  register: (registry: BlockRegistry) => Pick<NextpressBlocks, "BlockParser" | "BlockRenderer">;
  /**
   * Pre-load block components so they're cached before first render. With no
   * argument it warms `config.cacheWarmer.blocks`; pass an explicit list to
   * override. Uses the registry active when it's called, so call it after
   * `register`. Failures are swallowed (a missing block simply isn't warmed).
   */
  warm: (blockNames?: string[]) => Promise<void>;
}

/**
 * Build the blocks module: merge the consumer's registry over the core
 * defaults, and return a `BlockParser` bound to that registry and the API URL.
 * No `fs`, no `process.cwd()` (design rule 5) — resolution is pure registry
 * lookup.
 */
export function createBlocks(
  ctx: NextpressContext,
  resolveLocaleUrls?: () => Promise<LocaleUrls>
): NextpressBlocks {
  // Consumer entries win over core defaults for the same key (design rule 6).
  const registry: BlockRegistry = { ...coreBlocks, ...(ctx.blocks ?? {}) };

  // Register the merged registry in the server-only store. It is NOT threaded
  // through the `parser` prop: that prop is serialized into every block
  // component (including "use client" blocks), and the registry holds loader
  // functions that cannot cross the server/client boundary. The parser reads it
  // back from the store at render time (see registry-store.ts).
  setActiveRegistry(registry, !!ctx.blocks);

  const BlockParser: React.FC<NextpressBlockParserProps> = ({ blocks, language }) => {
    const parser: ParserContext = {
      apiUrl: ctx.apiUrl,
      language: language ?? ctx.locales?.default,
      coreBlocks: ctx.coreBlocks,
    };
    // Multilingual sites resolve the per-locale domain map first (an async
    // server component). Single-language sites keep the plain synchronous path.
    if (ctx.locales && resolveLocaleUrls) {
      return React.createElement(LocalizedBlockParserJSX, { blocks, parser, resolveLocaleUrls });
    }
    return React.createElement(BaseBlockParser, { blocks, parser });
  };

  const BlockRenderer: React.FC<NextpressBlockRendererProps> = ({ block, language }) =>
    React.createElement(BlockParser, { blocks: block ? [block] : null, language });

  const register = (siteBlocks: BlockRegistry) => {
    setActiveRegistry({ ...registry, ...siteBlocks }, true);
    return { BlockParser, BlockRenderer };
  };

  const warm = (blockNames?: string[]) =>
    warmRegistry(getActiveRegistry(), blockNames ?? ctx.cacheWarmer?.blocks ?? []);

  return { BlockParser, BlockRenderer, registry, register, warm };
}

async function LocalizedBlockParser({
  blocks,
  parser,
  resolveLocaleUrls,
}: {
  blocks?: Block[] | null;
  parser: ParserContext;
  resolveLocaleUrls: () => Promise<LocaleUrls>;
}): Promise<React.ReactElement> {
  const { domains, defaultOrigin } = await resolveLocaleUrls();
  return React.createElement(BaseBlockParser, {
    blocks,
    parser: domains ? { ...parser, domains, defaultOrigin } : parser,
  });
}

// Async server components aren't assignable to the JSX element type in current
// React typings (see block-parser.tsx); alias through `FC` for createElement.
const LocalizedBlockParserJSX = LocalizedBlockParser as unknown as React.FC<{
  blocks?: Block[] | null;
  parser: ParserContext;
  resolveLocaleUrls: () => Promise<LocaleUrls>;
}>;
