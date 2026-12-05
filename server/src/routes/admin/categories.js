// /api/admin/categories: category management. The parent admin router already checked the role.

import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { ApiError } from "../../utils/ApiError.js";
import { slugify } from "../../utils/slugify.js";
import { categoryBodySchema, idParamsSchema } from "../../validation/adminSchemas.js";

function categoryExists() {
  return new ApiError(409, "CATEGORY_EXISTS", "A category with this name already exists.");
}

export function createAdminCategoriesRouter({ categoriesRepo }) {
  const router = Router();

  router.post("/", validate({ body: categoryBodySchema }), (req, res) => {
    const { name, icon } = req.validated.body;

    const category = categoriesRepo.create({ name, slug: slugify(name), icon });
    if (!category) {
      throw categoryExists();
    }
    res.status(201).json({ data: category });
  });

  router.put(
    "/:id",
    validate({ params: idParamsSchema, body: categoryBodySchema }),
    (req, res) => {
      const { id } = req.validated.params;
      const { name, icon } = req.validated.body;
      if (!categoriesRepo.findById(id)) {
        throw new ApiError(404, "NOT_FOUND", "Category not found.");
      }

      const category = categoriesRepo.update(id, { name, slug: slugify(name), icon });
      if (!category) {
        throw categoryExists();
      }
      res.json({ data: category });
    },
  );

  router.delete("/:id", validate({ params: idParamsSchema }), (req, res) => {
    const { id } = req.validated.params;
    if (!categoriesRepo.findById(id)) {
      throw new ApiError(404, "NOT_FOUND", "Category not found.");
    }
    if (categoriesRepo.hasProducts(id)) {
      throw new ApiError(
        409,
        "CATEGORY_NOT_EMPTY",
        "This category still has products. Move or delete them first.",
      );
    }
    categoriesRepo.remove(id);
    res.status(204).end();
  });

  return router;
}
