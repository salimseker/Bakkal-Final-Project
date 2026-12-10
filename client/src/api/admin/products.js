// Admin product endpoints (API.md §5 "Products & barcode"). List functions
// return the envelope ({ data, meta }); single-item functions return the
// Product. Every function throws ApiError on failure.

import { toQueryString } from "../catalog.js";
import { request } from "../http.js";

const PRODUCTS_PATH = "/api/admin/products";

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

/** POST /api/admin/products → the new Product. 409 BARCODE_TAKEN for a used barcode. */
export async function createAdminProduct(values) {
  const { data } = await request(PRODUCTS_PATH, { method: "POST", body: values });
  return data;
}

/** PUT /api/admin/products/:id (full replace) → the saved Product. */
export async function replaceAdminProduct(id, values) {
  const { data } = await request(`${PRODUCTS_PATH}/${id}`, { method: "PUT", body: values });
  return data;
}

/**
 * One product for the edit form.
 * TODO(mock): use GET /api/admin/products/:id once it is in API.md and merged.
 * Until then this reads the public GET /api/products/:id, so hidden products
 * answer 404 and cannot be opened for editing yet.
 */
export async function getAdminProduct(id, { signal } = {}) {
  const { data } = await request(`/api/products/${encodeURIComponent(id)}`, { signal });
  const { related: _related, ...product } = data;
  return product;
}

/** DELETE /api/admin/products/:id. 409 PRODUCT_HAS_ORDERS when the product is in any order. */
export async function deleteAdminProduct(id) {
  await request(`${PRODUCTS_PATH}/${id}`, { method: "DELETE" });
}
