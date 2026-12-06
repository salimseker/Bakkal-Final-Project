// /api/admin/coupons: coupon management. The parent admin router already checked the role.
// Coupons are never deleted: deactivate them with isActive: false.

import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { ApiError } from "../../utils/ApiError.js";
import { idParamsSchema } from "../../validation/adminSchemas.js";
import { couponBodySchema } from "../../validation/couponSchemas.js";

function couponExists() {
  return new ApiError(409, "COUPON_EXISTS", "A coupon with this code already exists.");
}

export function createAdminCouponsRouter({ couponsRepo }) {
  const router = Router();

  router.get("/", (req, res) => {
    res.json({ data: couponsRepo.findAll() });
  });

  router.post("/", validate({ body: couponBodySchema }), (req, res) => {
    const coupon = couponsRepo.create(req.validated.body);
    if (!coupon) {
      throw couponExists();
    }
    res.status(201).json({ data: coupon });
  });

  router.put("/:id", validate({ params: idParamsSchema, body: couponBodySchema }), (req, res) => {
    const { id } = req.validated.params;
    if (!couponsRepo.findById(id)) {
      throw new ApiError(404, "NOT_FOUND", "Coupon not found.");
    }

    const coupon = couponsRepo.replace(id, req.validated.body);
    if (!coupon) {
      throw couponExists();
    }
    res.json({ data: coupon });
  });

  return router;
}
