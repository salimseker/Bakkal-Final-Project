// /api/admin/orders: order management. The parent admin router already checked the role.

import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { idParamsSchema } from "../../validation/adminSchemas.js";
import { adminOrdersQuerySchema, orderStatusBodySchema } from "../../validation/orderSchemas.js";

export function createAdminOrdersRouter({ adminOrderService }) {
  const router = Router();

  router.get("/", validate({ query: adminOrdersQuerySchema }), (req, res) => {
    const query = req.validated.query;
    const { items, total, statusCounts } = adminOrderService.listOrders(query);
    res.json({
      data: items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
        statusCounts,
      },
    });
  });

  router.get("/:id", validate({ params: idParamsSchema }), (req, res) => {
    res.json({ data: adminOrderService.getOrder(req.validated.params.id) });
  });

  router.patch("/:id/status", validate({ params: idParamsSchema, body: orderStatusBodySchema }), (req, res) => {
    const { id } = req.validated.params;
    const order = adminOrderService.changeStatus(req.user.id, id, req.validated.body.status);
    res.json({ data: order });
  });

  return router;
}
