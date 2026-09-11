const PLACEHOLDER =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" fill="#E2E8F0"/><text x="40" y="46" font-family="sans-serif" font-size="11" fill="#64748B" text-anchor="middle">No image</text></svg>`,
  );

/**
 * Single resolver for all image path shapes stored in the unified
 * company_adminstration database (MIGRATION-MATRIX §3.5):
 *
 *  1. `uploads/...`            → new uploads        → {origin}/storage/{path}
 *  2. bare filename            → migrated legacy    → {origin}/storage/assets/{name}
 *  3. bare filename (product
 *     categories)              → migrated legacy    → {origin}/storage/uploads/product_categories/{name}
 *  4. empty/null               → placeholder
 *
 * Legacy filenames contain spaces, parentheses and double extensions —
 * every path segment is URI-encoded.
 */
export function resolveImageUrl(
  path: string | null | undefined,
  options?: { productCategoryLegacy?: boolean },
): string {
  const origin = (import.meta.env.VITE_API_ORIGIN as string) ?? '';

  if (!path) return PLACEHOLDER;

  const encoded = path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  if (path.startsWith('uploads/')) {
    return `${origin}/storage/${encoded}`;
  }

  if (options?.productCategoryLegacy) {
    return `${origin}/storage/uploads/product_categories/${encoded}`;
  }

  return `${origin}/storage/assets/${encoded}`;
}
