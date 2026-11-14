/**
 * Converts a string into a URL-friendly, lowercase slug
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[\s\W-]+/g, "-") // Replace spaces and special characters with single dash
    .replace(/^-+|-+$/g, ""); // Remove leading and trailing dashes
}
