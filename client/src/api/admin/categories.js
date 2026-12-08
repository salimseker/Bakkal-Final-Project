// Admin category endpoints (API.md §5 "Categories"). The list itself comes from
// the public GET /api/categories: use listCategories() in api/catalog.js.
// Every function throws ApiError on failure.

import { request } from "../http.js";

const CATEGORIES_PATH = "/api/admin/categories";

/** POST /api/admin/categories → Category. 409 CATEGORY_EXISTS for a used name. */
export async function createCategory({ name, icon }) {
  const { data } = await request(CATEGORIES_PATH, { method: "POST", body: { name, icon } });
  return data;
}

/** PUT /api/admin/categories/:id → Category. Replaces both fields, so always send the icon too. */
export async function updateCategory(id, { name, icon }) {
  const { data } = await request(`${CATEGORIES_PATH}/${id}`, { method: "PUT", body: { name, icon } });
  return data;
}

/** DELETE /api/admin/categories/:id. 409 CATEGORY_NOT_EMPTY while it still has products. */
export async function deleteCategory(id) {
  await request(`${CATEGORIES_PATH}/${id}`, { method: "DELETE" });
}
