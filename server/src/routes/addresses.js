// /api/addresses: the logged-in customer's delivery addresses.

import { Router } from "express";
import { validate } from "../middleware/validate.js";
import { addressBodySchema, addressIdParamsSchema } from "../validation/accountSchemas.js";

export function createAddressesRouter({ addressService }) {
  const router = Router();

  router.get("/", (req, res) => {
    res.json({ data: addressService.list(req.user.id) });
  });

  router.post("/", validate({ body: addressBodySchema }), (req, res) => {
    const address = addressService.create(req.user.id, req.validated.body);
    res.status(201).json({ data: address });
  });

  router.put(
    "/:id",
    validate({ params: addressIdParamsSchema, body: addressBodySchema }),
    (req, res) => {
      const address = addressService.replace(req.user.id, req.validated.params.id, req.validated.body);
      res.json({ data: address });
    },
  );

  router.delete("/:id", validate({ params: addressIdParamsSchema }), (req, res) => {
    addressService.remove(req.user.id, req.validated.params.id);
    res.status(204).end();
  });

  return router;
}
