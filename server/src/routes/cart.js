// /api/cart: public cart check for guests and customers alike.

import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { cartValidateBodySchema } from "../validation/cartSchemas.js";

export function createCartRouter({ cartService }) {
  const router = Router();

  router.post("/validate", validate({ body: cartValidateBodySchema }), (req, res) => {
    res.json({ data: cartService.validate(req.validated.body.items) });
  });

  return router;
}
