/**
 * Lower case without accents, matching the database's search_normalize():
 * "Jalapeño" and "jalapeno" both become "jalapeno".
 */
export function normalizeSearch(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
