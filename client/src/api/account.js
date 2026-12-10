// Customer account endpoints (API.md §4). Profile and password changes live in
// api/auth.js (updateProfile, changePassword). Each function throws ApiError.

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
