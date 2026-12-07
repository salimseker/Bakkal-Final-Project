// /api/favorites: the logged-in customer's favorite products.

import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { ApiError } from "../utils/ApiError.js";
import { productIdParamsSchema } from "../validation/accountSchemas.js";

export function createFavoritesRouter({ favoritesRepo, productsRepo }) {
  const router = Router();

  router.get("/", (req, res) => {
    res.json({ data: favoritesRepo.findProductsByUser(req.user.id) });
  });

  router.put("/:productId", validate({ params: productIdParamsSchema }), (req, res) => {
    const { productId } = req.validated.params;
    if (!productsRepo.findActiveById(productId)) {
      throw new ApiError(404, "NOT_FOUND", "Product not found.");
    }
    favoritesRepo.add(req.user.id, productId);
    res.status(204).end();
  });

  router.delete("/:productId", validate({ params: productIdParamsSchema }), (req, res) => {
    favoritesRepo.remove(req.user.id, req.validated.params.productId);
    res.status(204).end();
  });

  return router;
}
