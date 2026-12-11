// Customer account endpoints (API.md §4): favorites and addresses. Profile and
// password changes live in api/auth.js (updateProfile, changePassword).
// Each function throws ApiError on failure.

import { request } from "./http.js";

/** GET /api/favorites: the customer's favorite products, newest first (active only). */
export async function listFavorites({ signal } = {}) {
  const { data } = await request("/api/favorites", { signal });
  return data;
}

/** PUT /api/favorites/:productId (idempotent). */
export async function addFavorite(productId) {
  await request(`/api/favorites/${productId}`, { method: "PUT" });
}

/** DELETE /api/favorites/:productId (idempotent). */
export async function removeFavorite(productId) {
  await request(`/api/favorites/${productId}`, { method: "DELETE" });
}

/** GET /api/addresses: the customer's addresses, default first. */
export async function listAddresses({ signal } = {}) {
  const { data } = await request("/api/addresses", { signal });
  return data;
}

/** POST /api/addresses. Throws ApiError 409 ADDRESS_LIMIT for a sixth address. */
export async function createAddress({ title, city, district, fullAddress, isDefault }) {
  const { data } = await request("/api/addresses", {
    method: "POST",
    body: { title, city, district, fullAddress, isDefault },
  });
  return data;
}

/** PUT /api/addresses/:id with every field; isDefault: true makes it the default. */
export async function updateAddress(id, { title, city, district, fullAddress, isDefault }) {
  const { data } = await request(`/api/addresses/${id}`, {
    method: "PUT",
    body: { title, city, district, fullAddress, isDefault },
  });
  return data;
}

/** DELETE /api/addresses/:id. The server picks a new default when needed. */
export async function deleteAddress(id) {
  await request(`/api/addresses/${id}`, { method: "DELETE" });
}
