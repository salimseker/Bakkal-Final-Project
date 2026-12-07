// All SQL for the favorites table. Lists return Product objects of the API contract.

import { toProduct } from "./productsRepo.js";

export function createFavoritesRepo(db) {
  // Only active products are shown; a favorite of a hidden product stays saved but invisible.
  const selectProducts = db.prepare(`
    SELECT p.*, c.name AS category_name, c.slug AS category_slug
    FROM favorites f
    JOIN products p ON p.id = f.product_id
    JOIN categories c ON c.id = p.category_id
    WHERE f.user_id = ? AND p.is_active = 1
    ORDER BY f.created_at DESC, f.rowid DESC`);
  const insertFavorite = db.prepare("INSERT OR IGNORE INTO favorites (user_id, product_id) VALUES (?, ?)");
  const deleteFavorite = db.prepare("DELETE FROM favorites WHERE user_id = ? AND product_id = ?");

  return {
    /** The user's favorite products, newest first. */
    findProductsByUser(userId) {
      return selectProducts.all(userId).map(toProduct);
    },

    /** Adds the favorite; adding it twice changes nothing. */
    add(userId, productId) {
      insertFavorite.run(userId, productId);
    },

    /** Removes the favorite; removing one that is not there changes nothing. */
    remove(userId, productId) {
      deleteFavorite.run(userId, productId);
    },
  };
}
