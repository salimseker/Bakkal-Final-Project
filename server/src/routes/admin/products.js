// /api/admin/products: product management. The parent admin router already checked the role.

import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { ApiError } from "../../utils/ApiError.js";
import {
  adminProductsQuerySchema,
  idParamsSchema,
  productBodySchema,
  productPatchSchema,
} from "../../validation/adminSchemas.js";

function productNotFound() {
  return new ApiError(404, "NOT_FOUND", "Product not found.");
}

function barcodeTaken() {
  return new ApiError(409, "BARCODE_TAKEN", "This barcode is already used by another product.");
}

export function createAdminProductsRouter({ productsRepo, categoriesRepo }) {
  const router = Router();

  // The foreign key would reject an unknown category too; this gives a readable field error.
  function assertCategoryExists(categoryId) {
    if (!categoriesRepo.findById(categoryId)) {
      throw new ApiError(400, "VALIDATION_ERROR", "Some fields are invalid.", [
        { field: "categoryId", message: "This category does not exist." },
      ]);
    }
  }

  router.get("/", validate({ query: adminProductsQuerySchema }), (req, res) => {
    const query = req.validated.query;
    const { items, total } = productsRepo.searchAdmin(query);

    res.json({
      data: items,
      meta: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
    });
  });

  // Any product, hidden ones included (the edit page needs them).
  router.get("/:id", validate({ params: idParamsSchema }), (req, res) => {
    const product = productsRepo.findById(req.validated.params.id);
    if (!product) {
      throw productNotFound();
    }
    res.json({ data: product });
  });

  router.post("/", validate({ body: productBodySchema }), (req, res) => {
    const fields = req.validated.body;
    assertCategoryExists(fields.categoryId);

    const product = productsRepo.create(fields);
    if (!product) {
      throw barcodeTaken();
    }
    res.status(201).json({ data: product });
  });

  router.put(
    "/:id",
    validate({ params: idParamsSchema, body: productBodySchema }),
    (req, res) => {
      const { id } = req.validated.params;
      const fields = req.validated.body;
      if (!productsRepo.findById(id)) {
        throw productNotFound();
      }
      assertCategoryExists(fields.categoryId);

      const product = productsRepo.replace(id, fields);
      if (!product) {
        throw barcodeTaken();
      }
      res.json({ data: product });
    },
  );

  router.patch(
    "/:id",
    validate({ params: idParamsSchema, body: productPatchSchema }),
    (req, res) => {
      const { id } = req.validated.params;
      if (!productsRepo.findById(id)) {
        throw productNotFound();
      }
      res.json({ data: productsRepo.patch(id, req.validated.body) });
    },
  );

  router.delete("/:id", validate({ params: idParamsSchema }), (req, res) => {
    const { id } = req.validated.params;
    if (!productsRepo.findById(id)) {
      throw productNotFound();
    }
    if (productsRepo.hasOrders(id)) {
      throw new ApiError(
        409,
        "PRODUCT_HAS_ORDERS",
        "This product appears in orders and cannot be deleted. Hide it instead.",
      );
    }
    productsRepo.remove(id);
    res.status(204).end();
  });

  return router;
}
