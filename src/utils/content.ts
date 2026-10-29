import type { Block, Post } from "../types";

/** Concatenate `arr` onto itself `repeats` times into one flat array. */
export const makeRepeated = (arr: any, repeats: number) =>
  ([] as any[]).concat(...Array.from({ length: repeats }, () => arr));

/**
 * Collect the unique `category_names` across a list of posts, dropping the
 * default "Uncategorized" term (id 1).
 */
export function getAllCategoriesFromPosts(posts: any): any[] {
  let allCategories: any = [];
  for (const i in posts) {
    for (const j in posts[i].category_names) {
      if (allCategories.some((item: any) => item.id === posts[i].category_names[j].id)) {
        continue;
      }
      allCategories.push(posts[i].category_names[j]);
    }
  }
  // Remove the "Uncategorized" category.
  allCategories = allCategories.filter((item: any) => item.id !== 1);

  return allCategories;
}

/**
 * Reassemble a flat ACF repeater (`<key>_<index>_<property>`) back into an array
 * of objects, dropping empty rows.
 */
export function getRepeaterData(array: any, key: string): any[] {
  if (typeof key !== "string") {
    throw new Error("Input key must be a string.");
  }

  const regex = new RegExp(`^${key}_(\\d+)_(.+)$`);

  const repeaterData: any = [];
  Object.entries(array).forEach(([dataKey, value]) => {
    const match = dataKey.match(regex);
    if (match) {
      const index = parseInt(match[1]);
      const property = match[2];

      if (!repeaterData[index]) {
        repeaterData[index] = {};
      }
      repeaterData[index][property] = value;
    }
  });

  return repeaterData.filter((data: any) => Object.keys(data).length !== 0);
}

/**
 * Merge a page's own blocks with the settings-level before/after content,
 * de-duplicating header/footer blocks (the post's own win), then stamp each
 * block with the current post. `before` places the settings blocks first.
 */
export const parseTemplateBlocks = (
  postBlocks: Block[] = [],
  settingsBlocks: Block[] = [],
  post: Post,
  before: boolean = false
) => {
  const headerFooterMap = new Map();
  postBlocks.forEach((block) => {
    if (
      block.blockName &&
      (block.blockName.toLowerCase().includes("header") ||
        block.blockName.toLowerCase().includes("footer"))
    ) {
      headerFooterMap.set(block.blockName, block);
    }
  });

  const filteredSettingsBlocks = settingsBlocks.filter((block) => {
    if (!block.blockName) return true;

    return !headerFooterMap.has(block.blockName);
  });

  let blocks = before
    ? [...filteredSettingsBlocks, ...postBlocks]
    : [...postBlocks, ...filteredSettingsBlocks];

  blocks = additionalPostData(blocks, post);
  return blocks;
};

/** Stamp every block with `data.current_post` (a copy of `post`) if unset. */
export const additionalPostData = (blocks: Block[], post: Post) => {
  if (blocks && blocks.length > 0) {
    blocks.map((block: Block) => {
      if (!block.data) {
        block.data = {};
      }
      if (!block.data.current_post) {
        block.data.current_post = { ...post };
      }
    });
  }
  return blocks;
};
