import React from "react";
import type { Block } from "../types";
import type {
  BlockComponent,
  BlockLoader,
  BlockModule,
  BlockRegistry,
  ParserContext,
} from "./types";
import { Fallback } from "./fallback";
import { getActiveRegistry, warnIfNoSiteBlocks } from "./registry-store";

/**
 * Registry-based block parser. Replaces the boilerplate's `fs` + `process.cwd()`
 * + relative `themes/` dynamic imports (design rule 5): every block resolves
 * through the merged registry the consumer passes as `config.blocks`, layered
 * over the package core defaults.
 *
 * The `parser` context (API URL, locale) is threaded down to every block and
 * inner block. A block renders its children with
 * `<BlockParser blocks={innerBlocks} parser={parser} />`, so the locale reaches
 * arbitrarily deep nesting (design rule 9). The registry itself is held in the
 * server-only registry store (see `registry-store.ts`), not on `parser`, since
 * `parser` is serialized into every block component — including "use client"
 * ones — and the registry holds loader functions that cannot cross that boundary.
 */

/** Per-registry cache of resolved components, so each block loads once. */
const resolvedCache = new WeakMap<BlockRegistry, Map<string, BlockComponent | null>>();

function cacheFor(registry: BlockRegistry): Map<string, BlockComponent | null> {
  let cache = resolvedCache.get(registry);
  if (!cache) {
    cache = new Map();
    resolvedCache.set(registry, cache);
  }
  return cache;
}

function getComponent(mod: BlockModule): BlockComponent {
  const anyMod = mod as { default?: BlockComponent } & Record<string, BlockComponent>;
  return anyMod.default || (Object.values(anyMod)[0] as BlockComponent);
}

/**
 * The registry keys block names as WordPress emits them (`core/group`,
 * `acf/<theme>--<name>`). A few forgiving aliases cover registries generated
 * with or without the `acf/`/`core/` prefix.
 */
function candidateKeys(blockName: string): string[] {
  const keys = [blockName];
  if (blockName.startsWith("acf/")) keys.push(blockName.slice(4));
  if (!blockName.includes("/")) keys.push(`core/${blockName}`);
  return keys;
}

function findLoader(blockName: string, registry: BlockRegistry): BlockLoader | undefined {
  for (const key of candidateKeys(blockName)) {
    const loader = registry[key];
    if (loader) return loader;
  }
  return undefined;
}

async function resolveComponent(
  blockName: string,
  registry: BlockRegistry
): Promise<BlockComponent | null> {
  const cache = cacheFor(registry);
  if (cache.has(blockName)) return cache.get(blockName) ?? null;

  const loader = findLoader(blockName, registry);
  if (!loader) {
    warnIfNoSiteBlocks(blockName);
    cache.set(blockName, null);
    return null;
  }

  try {
    const component = getComponent(await loader());
    cache.set(blockName, component);
    return component;
  } catch {
    // A registry entry that fails to load falls back rather than crashing the
    // page; cache the miss so we don't retry the broken import every render.
    cache.set(blockName, null);
    return null;
  }
}

/**
 * Pre-resolve a list of block names so their components are loaded and cached
 * before first render. Replaces the boilerplate's `warmComponentCache`; failures
 * are swallowed (a missing block simply isn't warmed).
 */
export async function warmRegistry(
  registry: BlockRegistry,
  blockNames: string[]
): Promise<void> {
  await Promise.all(blockNames.map((name) => resolveComponent(name, registry)));
}

export interface BlockParserProps {
  blocks?: Block[] | null;
  /**
   * Parser context (API URL, locale) — serializable, safe to pass to client
   * blocks. The top-level parser from `createNextpress().blocks.BlockParser`
   * supplies this; nested blocks forward the `parser` prop they receive.
   */
  parser: ParserContext;
  /** Override the threaded locale for this subtree; defaults to `parser.language`. */
  language?: string;
}

export function BlockParser({ blocks, parser, language }: BlockParserProps) {
  if (!blocks || blocks.length === 0) return null;

  const ctx: ParserContext =
    language !== undefined && language !== parser.language
      ? { ...parser, language }
      : parser;

  return (
    <>
      {blocks.map((block, index) => (
        <BlockRendererJSX key={block.id ?? index} block={block} parser={ctx} />
      ))}
    </>
  );
}

// Async Server Component: resolves the block's component (a dynamic import) and
// renders it. Typed as a plain async function rather than `React.FC`, whose
// return type excludes `Promise` under @types/react 19 (async components aren't
// `FC`). Used as `<BlockRenderer … />`; the function declaration hoists above
// `BlockParser`.
async function BlockRenderer({
  block,
  parser,
}: {
  block: Block;
  parser: ParserContext;
}): Promise<React.ReactElement | null> {
  const { blockName, innerBlocks } = block;

  if (blockName) {
    // The registry lives in the server-only store, not on `parser` — `parser`
    // is serialized into every block component (including "use client" ones),
    // and the registry holds loader functions that cannot cross that boundary.
    const Component = await resolveComponent(blockName, getActiveRegistry());
    if (Component) {
      return <Component {...block} language={parser.language} parser={parser} />;
    }

    // Unknown block with raw HTML: hand it to the fallback, which parses the
    // HTML and recurses into any inner blocks.
    if (block.innerHTML) {
      return <Fallback {...block} language={parser.language} parser={parser} />;
    }
  }

  // No name match and no HTML: render inner blocks directly if there are any.
  if (innerBlocks && innerBlocks.length > 0) {
    return <BlockParser blocks={innerBlocks} parser={parser} />;
  }

  return null;
}

// Async Server Components aren't assignable to the JSX element type in current
// React typings (their return is a `Promise`) — under @types/react 18 and 19
// alike. Alias through `FC` for the JSX call site; the RSC runtime awaits the
// promise at render time. The async `BlockRenderer` above keeps its real
// (Promise) signature for any direct callers.
const BlockRendererJSX = BlockRenderer as unknown as React.FC<{
  block: Block;
  parser: ParserContext;
}>;
