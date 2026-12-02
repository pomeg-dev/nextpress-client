import type React from "react";
import type { Block } from "../types";
import type { NextpressCoreBlocksConfig } from "../config";
import type { LocaleDomains } from "../i18n/localize-url";

/**
 * The context the parser threads down through every block, including inner
 * blocks. A block component receives it as the `parser` prop and passes it
 * straight back to a nested `<BlockParser>` so recursion keeps the API URL (for
 * link rewriting) and the locale.
 *
 * This object is passed as a prop to every resolved block component, including
 * `"use client"` ones, so it must stay fully serializable: no functions. The
 * block *registry* (a map of loader functions) is NOT part of it — it is held
 * in the server-only registry store and read back by the parser at render time.
 */
export interface ParserContext {
  /** WordPress base URL, for rewriting CMS links to site-relative paths. */
  apiUrl: string;
  /** Polylang locale for this render, threaded to every block (design rule 9). */
  language?: string;
  /** Core-block spacing overrides from `config.coreBlocks` (plain strings, so serializable). */
  coreBlocks?: NextpressCoreBlocksConfig;
  /** Per-locale domain map (see `localizeUrl`); absent when the feature is off. */
  domains?: LocaleDomains;
  /** The default origin, set alongside `domains`. */
  defaultOrigin?: string;
}

/**
 * `linkFilter` options for a block: the threaded language plus the domain map.
 * `undefined` when the feature is off, so `linkFilter` output is unchanged.
 */
export function linkOptions(parser: ParserContext | undefined, language?: string) {
  if (!parser?.domains) return undefined;
  return {
    domains: parser.domains,
    defaultOrigin: parser.defaultOrigin,
    language: language ?? parser.language,
  };
}

/**
 * Props every block component is rendered with: the WordPress block, plus the
 * threaded locale and parser context. Core blocks and consumer theme/override
 * blocks share this shape.
 */
export type BlockComponentProps = Block & {
  /** Threaded locale (design rule 9). */
  language?: string;
  /** Parser context — forward to a nested `<BlockParser parser={parser} />`. */
  parser?: ParserContext;
};

export type BlockComponent = React.ComponentType<BlockComponentProps>;

/** A block module: default export, or the first named export, is the component. */
export type BlockModule =
  | { default: BlockComponent }
  | Record<string, BlockComponent>;

/** A lazy loader for a block component, enabling per-block code splitting. */
export type BlockLoader = () => Promise<BlockModule>;

/**
 * Maps a WordPress block name (`core/group`, `acf/<theme>--<name>`) to a lazy
 * loader. The consumer generates its entries with `bin/gen-registry.ts` and
 * passes them as `config.blocks`; the package merges them over the core
 * defaults. No `fs`, no `process.cwd()` (design rule 5).
 */
export type BlockRegistry = Record<string, BlockLoader>;
