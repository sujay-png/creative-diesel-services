/**
 * Make user-typed text safe inside a PostgREST `.or()` filter string.
 * Commas and parentheses would split/close the filter (product descriptions
 * like "BOLT HEX (M16X2.0X40X8.8)" contain both); %, * and \ are LIKE wildcards.
 */
export function cleanSearch(query: string): string {
  return query.replace(/[,()%*\\]/g, " ").replace(/\s+/g, " ").trim();
}

/** Escape LIKE wildcards so `.ilike()` does an exact, case-insensitive match. */
export function escapeLike(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&");
}
