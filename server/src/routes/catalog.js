// Public catalog: categories and active products. Routers stay thin:
// validate, call the repository, send the envelope.

import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { ApiError } from "../utils/ApiError.js";
import { listProductsQuerySchema, productIdParamsSchema } from "../validation/catalogSchemas.js";

const RELATED_PRODUCTS_LIMIT = 4;

export function createCatalogRouter({ categoriesRepo, productsRepo }) {
  const router = Router();

  router.get("/categories", (req, res) => {
    res.json({ data: categoriesRepo.findAll() });
  });

  router.get("/products", validate({ query: listProductsQuerySchema }), (req, res) => {
    const query = req.validated.query;
    const { items, total } = productsRepo.search(query);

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

  router.get("/products/:id", validate({ params: productIdParamsSchema }), (req, res) => {
    const product = productsRepo.findActiveById(req.validated.params.id);
    if (!product) {
      throw new ApiError(404, "NOT_FOUND", "Product not found.");
    }
    const related = productsRepo.findRelated(product, RELATED_PRODUCTS_LIMIT);
    res.json({ data: { ...product, related } });
  });

  return router;
}
