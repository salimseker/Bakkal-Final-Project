// Public catalog endpoints (API.md §3). Lists resolve to the whole envelope
// ({ data, meta }) so pages can paginate; single resources resolve to `data`.
// Every function throws ApiError on failure.

import { request } from "./http.js";

/** Builds "?a=1&b=2" from an object, skipping null, undefined, "" and false. */
export function toQueryString(params = {}) {
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "" || value === false) continue;
    searchParams.set(key, String(value));
  }
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

/** GET /api/categories → { data: Category[] } */
export function listCategories({ signal } = {}) {
  return request("/api/categories", { signal });
}

/**
 * GET /api/products → { data: Product[], meta }
 * params: category (slug), q, sort, onSale, inStock, minPrice, maxPrice (kuruş), page, limit
 */
export function listProducts(params = {}, { signal } = {}) {
  return request(`/api/products${toQueryString(params)}`, { signal });
}

/** GET /api/products/:id → Product & { related: Product[] } */
export async function getProduct(id, { signal } = {}) {
  const { data } = await request(`/api/products/${encodeURIComponent(id)}`, { signal });
  return data;
}
