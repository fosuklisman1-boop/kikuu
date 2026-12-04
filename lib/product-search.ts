// Product search: every word the shopper types must appear (as a substring,
// case-insensitive) in the product's name or description. Replaces the old
// Postgres full-text search (textSearch → to_tsquery), which threw a syntax
// error on multi-word queries ("air fryer"), never matched partial words
// ("shir" → shirt) and missed stemmed variants.

const MAX_TERMS = 6

// Characters that are special in PostgREST filter strings or LIKE patterns.
const UNSAFE = /[%_\\*,()":]/g

export function searchTerms(query: string): string[] {
  return query
    .replace(UNSAFE, ' ')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_TERMS)
}

// Each .or() call is ANDed with the others, so all terms must match.
export function applyProductSearch<T>(q: T, query: string): T {
  let out: any = q
  for (const term of searchTerms(query)) {
    out = out.or(`name.ilike.%${term}%,description.ilike.%${term}%`)
  }
  return out as T
}
