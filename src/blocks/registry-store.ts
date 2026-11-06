import type { BlockRegistry } from "./types";

/**
 * Module-scoped holder for the active block registry.
 *
 * The registry maps block names to lazy `import()` loaders — i.e. it holds
 * *functions*, which cannot cross the server/client boundary. It must therefore
 * never travel on the `parser` prop: `BlockRenderer` passes `parser` to every
 * resolved block component, and a `"use client"` block (headers, footers, …)
 * would make React try to serialize those loaders and throw
 * ("Functions cannot be passed directly to Client Components").
 *
 * Instead the registry is registered here once, when `createBlocks` builds the
 * instance, and the parser reads it back at render time. This is safe as a
 * module singleton because the registry is a per-app constant: one
 * `createNextpress()` instance owns one merged registry, so concurrent requests
 * all register the identical object. (An app that builds two instances with
 * different registries would share the last one registered — not a supported
 * configuration; render blocks through a single `nextpress.blocks.BlockParser`.)
 */
let activeRegistry: BlockRegistry | null = null;

export function setActiveRegistry(registry: BlockRegistry): void {
  activeRegistry = registry;
}

export function getActiveRegistry(): BlockRegistry {
  if (!activeRegistry) {
    throw new Error(
      "[nextpress] No active block registry. Render blocks through " +
        "`nextpress.blocks.BlockParser` (from `createNextpress().blocks`), " +
        "which registers the registry for the request."
    );
  }
  return activeRegistry;
}
