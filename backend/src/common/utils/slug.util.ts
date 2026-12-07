/**
 * Generate a URL-safe slug from a title. Collapses whitespace/punctuation to hyphens.
 */
export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Ensure uniqueness by appending -2, -3, ... when `exists` returns true for a candidate.
 */
const PUBLIC_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** True for slugs produced by `slugify` / `uniqueSlug`. */
export function isPublicSlug(value: string): boolean {
  return value.length > 0 && value.length <= 90 && PUBLIC_SLUG.test(value);
}

export async function uniqueSlug(
  base: string,
  exists: (candidate: string) => Promise<boolean>,
): Promise<string> {
  const root = slugify(base) || 'item';
  let candidate = root;
  let n = 2;
  while (await exists(candidate)) {
    candidate = `${root}-${n}`.slice(0, 90);
    n += 1;
  }
  return candidate;
}
