// /api/admin/barcode/:code: product data for a barcode (Open Food Facts).

import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { barcodeParamsSchema } from "../../validation/adminSchemas.js";

export function createAdminBarcodeRouter({ barcodeService }) {
  const router = Router();

  router.get("/:code", validate({ params: barcodeParamsSchema }), async (req, res) => {
    const info = await barcodeService.lookup(req.validated.params.code);
    res.json({ data: info });
  });

  return router;
}
