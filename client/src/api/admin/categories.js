// Categories for the admin panel. The list comes from the public
// GET /api/categories (API.md §5 "Categories"); create, rename and delete
// are added with the categories page.

import { request } from "../http.js";

/** GET /api/categories → Category[] ({ id, name, slug, icon, productCount }). */
export async function listCategories({ signal } = {}) {
  const { data } = await request("/api/categories", { signal });
  return data;
}
