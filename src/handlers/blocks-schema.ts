import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import type { NextpressContext } from "../config";

/**
 * Blocks-schema route handler factory (the deferred `app/api/blocks/route.ts`).
 *
 * Reports each theme block and its field schema (read from
 * `<themesDir>/<theme>/blocks/<block>/fields.json`) to the WordPress admin so
 * the block editor knows what fields each custom block exposes.
 *
 * This reads the filesystem, which is inherently about the *consumer's* on-disk
 * `themes/` folder — so the consumer passes the absolute directory in. The
 * package never calls `process.cwd()` itself (design rule 3/5); the consumer's
 * one-line route supplies it:
 *
 * ```ts
 * import path from "path";
 * export const { GET } = nextpress.handlers.blocksSchema({
 *   themesDir: path.join(process.cwd(), "themes"),
 * });
 * ```
 */

export interface BlocksSchemaOptions {
  /** Absolute path to the consumer's `themes/` directory. */
  themesDir: string;
}

interface BlockFields {
  key?: string;
  label: string;
  type: string;
}

interface SchemaBlock {
  id: string;
  blockName: string;
  fields: BlockFields[];
}

interface ThemeBlocks {
  [theme: string]: SchemaBlock[];
}

export function createBlocksSchemaHandler(
  _ctx: NextpressContext,
  options: BlocksSchemaOptions
) {
  const themesDirectory = options?.themesDir;

  if (!themesDirectory) {
    throw new Error(
      "[nextpress] handlers.blocksSchema() requires `themesDir`. Pass path.join(process.cwd(), 'themes')."
    );
  }

  async function getBlockInfo(theme: string, file: string): Promise<SchemaBlock> {
    const fieldsJsonPath = path.join(themesDirectory, theme, "blocks", file, "fields.json");

    let fields: BlockFields[] = [];
    try {
      const fieldsJsonContent = await fs.readFile(fieldsJsonPath, "utf-8");
      fields = JSON.parse(fieldsJsonContent);
      fields = await resolveFieldRefs(fields, theme);
    } catch {
      // No fields.json (or unreadable): report the block with no fields.
    }

    return {
      id: `${theme}--${path.basename(file)}`,
      blockName: path.basename(file),
      fields,
    };
  }

  /**
   * Expand `{ "$ref": "name" }` entries by inlining
   * `<themesDir>/<theme>/_partials/<name>.json` (one field or an array of
   * fields), so repeated field groups live in one place.
   */
  async function loadPartial(theme: string, name: string): Promise<unknown> {
    // Refs are file names, not paths: keep them inside the theme's _partials dir.
    if (path.basename(name) !== name) {
      console.error(`Invalid field $ref "${name}" for theme "${theme}"`);
      return null;
    }
    try {
      const content = await fs.readFile(
        path.join(themesDirectory, theme, "_partials", `${name}.json`),
        "utf-8"
      );
      return JSON.parse(content);
    } catch (error) {
      console.error(`Unable to resolve field $ref "${name}" for theme "${theme}":`, error);
      return null;
    }
  }

  async function resolveFieldRefs(fields: BlockFields[], theme: string): Promise<BlockFields[]> {
    if (!Array.isArray(fields)) return fields;

    const resolved: BlockFields[] = [];
    for (const field of fields) {
      const ref = (field as { $ref?: unknown } | null)?.$ref;
      if (typeof ref === "string") {
        const partial = await loadPartial(theme, ref);
        if (Array.isArray(partial)) resolved.push(...(partial as BlockFields[]));
        else if (partial) resolved.push(partial as BlockFields);
      } else {
        resolved.push(field);
      }
    }
    return resolved;
  }

  async function safelyGetThemeBlocks(theme: string): Promise<SchemaBlock[]> {
    const themeBlocksDirectory = path.join(themesDirectory, theme, "blocks");
    try {
      await fs.access(themeBlocksDirectory);
      const files = await fs.readdir(themeBlocksDirectory);
      return await Promise.all(files.map((file) => getBlockInfo(theme, file)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        console.error(`Unexpected error accessing theme blocks directory ${theme}:`, error);
      }
      return [];
    }
  }

  async function GET(request: NextRequest): Promise<NextResponse> {
    const themeParam = request.nextUrl.searchParams.get("theme");

    try {
      if (themeParam) {
        const themes = themeParam.split(",").map((t) => t.trim());
        let allBlocks: SchemaBlock[] = [];
        for (const theme of themes) {
          const blocks = await safelyGetThemeBlocks(theme);
          allBlocks = allBlocks.concat(blocks);
        }
        return NextResponse.json(allBlocks);
      }

      const themes = await fs.readdir(themesDirectory);
      const themeBlocks: ThemeBlocks = {};
      for (const theme of themes) {
        const blocks = await safelyGetThemeBlocks(theme);
        if (blocks.length > 0) {
          themeBlocks[theme] = blocks;
        }
      }
      return NextResponse.json(themeBlocks);
    } catch (error) {
      console.error("Error reading themes directory:", error);
      return NextResponse.json({ error: "Unable to retrieve blocks" }, { status: 500 });
    }
  }

  return { GET };
}
