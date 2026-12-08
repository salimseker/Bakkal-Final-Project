// /api/admin: every route below requires a logged-in admin (401 / 403 otherwise).

import { Router } from "express";
import { requireAdmin } from "../../middleware/requireAdmin.js";
import { createAdminBarcodeRouter } from "./barcode.js";
import { createAdminCategoriesRouter } from "./categories.js";
import { createAdminCouponsRouter } from "./coupons.js";
import { createAdminOrdersRouter } from "./orders.js";
import { createAdminProductsRouter } from "./products.js";

export function createAdminRouter({
  requireAuth,
  productsRepo,
  categoriesRepo,
  barcodeService,
  couponsRepo,
  adminOrderService,
}) {
  const router = Router();

  router.use(requireAuth, requireAdmin);
  router.use("/products", createAdminProductsRouter({ productsRepo, categoriesRepo }));
  router.use("/categories", createAdminCategoriesRouter({ categoriesRepo }));
  router.use("/coupons", createAdminCouponsRouter({ couponsRepo }));
  router.use("/barcode", createAdminBarcodeRouter({ barcodeService }));
  router.use("/orders", createAdminOrdersRouter({ adminOrderService }));

  return router;
}
