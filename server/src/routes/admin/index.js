// /api/admin: every route below requires a logged-in admin (401 / 403 otherwise).

import { Router } from "express";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { createAdminCategoriesRouter } from "./categories.js";
import { createAdminProductsRouter } from "./products.js";

export function createAdminRouter({ requireAuth, productsRepo, categoriesRepo }) {
  const router = Router();

  router.use(requireAuth, requireAdmin);
  router.use("/products", createAdminProductsRouter({ productsRepo, categoriesRepo }));
  router.use("/categories", createAdminCategoriesRouter({ categoriesRepo }));

  return router;
}
