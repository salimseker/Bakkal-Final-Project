// /api/admin/stats: the dashboard numbers. The parent admin router already checked the role.

import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { revenueQuerySchema, topProductsQuerySchema } from "../../validation/statsSchemas.js";

export function createAdminStatsRouter({ statsService }) {
  const router = Router();

  router.get("/summary", (req, res) => {
    res.json({ data: statsService.summary() });
  });

  router.get("/revenue", validate({ query: revenueQuerySchema }), (req, res) => {
    res.json({ data: statsService.revenue(req.validated.query.days) });
  });

  router.get("/top-products", validate({ query: topProductsQuerySchema }), (req, res) => {
    res.json({ data: statsService.topProducts(req.validated.query) });
  });

  return router;
}
