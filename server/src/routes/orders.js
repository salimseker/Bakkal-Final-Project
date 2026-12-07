// /api/orders: the logged-in customer's orders. Routers stay thin: validate, call the service,
// send the envelope.

import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { placeOrderBodySchema } from "../validation/orderSchemas.js";

export function createOrdersRouter({ orderService }) {
  const router = Router();

  router.post("/", validate({ body: placeOrderBodySchema }), (req, res) => {
    const order = orderService.placeOrder(req.user.id, req.validated.body);
    res.status(201).location(`/api/orders/${order.id}`).json({ data: order });
  });

  return router;
}
