// /api/coupons: the customer checks a coupon code against the cart's subtotal.

import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { validateCouponBodySchema } from "../validation/couponSchemas.js";

export function createCouponsRouter({ couponService }) {
  const router = Router();

  router.post("/validate", validate({ body: validateCouponBodySchema }), (req, res) => {
    const { code, subtotal } = req.validated.body;
    res.json({ data: couponService.check(code, subtotal) });
  });

  return router;
}
