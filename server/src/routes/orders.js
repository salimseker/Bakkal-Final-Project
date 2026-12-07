// /api/orders: the logged-in customer's orders. Routers stay thin: validate, call the service,
// send the envelope.

import { Router } from "express";
import { validate } from "../middleware/validate.js";
import {
  listOrdersQuerySchema,
  orderIdParamsSchema,
  placeOrderBodySchema,
} from "../validation/orderSchemas.js";

export function createOrdersRouter({ orderService }) {
  const router = Router();

  router.get("/", validate({ query: listOrdersQuerySchema }), (req, res) => {
    const query = req.validated.query;
    const { items, total } = orderService.listOrders(req.user.id, query);
    res.json({
      data: items,
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    });
  });

  router.post("/", validate({ body: placeOrderBodySchema }), (req, res) => {
    const order = orderService.placeOrder(req.user.id, req.validated.body);
    res.status(201).location(`/api/orders/${order.id}`).json({ data: order });
  });

  router.get("/:id", validate({ params: orderIdParamsSchema }), (req, res) => {
    res.json({ data: orderService.getOrder(req.user.id, req.validated.params.id) });
  });

  router.post("/:id/cancel", validate({ params: orderIdParamsSchema }), (req, res) => {
    res.json({ data: orderService.cancelOrder(req.user.id, req.validated.params.id) });
  });

  return router;
}
