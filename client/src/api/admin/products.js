// Admin product endpoints (API.md §5 "Products & barcode"). List functions
// return the envelope ({ data, meta }); single-item functions return the
// Product. Every function throws ApiError on failure.

import { request } from "../http.js";

const PRODUCTS_PATH = "/api/admin/products";

function hasValue(value) {
  return value !== undefined && value !== null && value !== "";
}

/** Builds "?q=milk&page=2" from the filters that are set; "" when none are. */
export function toQueryString(params) {
  const entries = Object.entries(params)
    .filter(([, value]) => hasValue(value))
    .map(([key, value]) => [key, String(value)]);
  const query = new URLSearchParams(entries).toString();
  return query ? `?${query}` : "";
}

/**
 * GET /api/admin/products: hidden products included, newest first
 * (stock=low is sorted by stock, lowest first).
 */
export function listAdminProducts({ q, category, stock, active, page, limit } = {}, { signal } = {}) {
  const query = toQueryString({ q, category, stock, active, page, limit });
  return request(`${PRODUCTS_PATH}${query}`, { signal });
}

/** PATCH /api/admin/products/:id with { stock?, isActive? } (quick restock / hide-show). */
export async function updateAdminProduct(id, { stock, isActive }) {
  const { data } = await request(`${PRODUCTS_PATH}/${id}`, {
    method: "PATCH",
    body: { stock, isActive },
  });
  return data;
}
