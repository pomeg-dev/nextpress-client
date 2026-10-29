/**
 * Slugify a string: strip accents, lowercase, keep `[a-z0-9]`, and collapse
 * whitespace/dashes into single hyphens.
 */
export function slugify(str: string): string {
  return String(str)
    .normalize("NFKD") // split accented characters into base + diacritic marks
    .replace(/[̀-ͯ]/g, "") // remove the diacritics (all in the \u03xx block)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, "") // drop non-alphanumerics
    .replace(/\s+/g, "-") // spaces → hyphens
    .replace(/-+/g, "-"); // collapse consecutive hyphens
}
