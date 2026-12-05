// zod schemas for the customer's addresses and favorites. Limits come from the API contract.

import { z } from "zod";

const text = (label, min, max) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, `${label} must be at least ${min} characters.`)
    .max(max, `${label} must be at most ${max} characters.`);

/** Body of POST and PUT /api/addresses. */
export const addressBodySchema = z.object({
  title: text("Title", 1, 30),
  city: text("City", 2, 40),
  district: text("District", 2, 40),
  fullAddress: text("Address", 10, 250),
  isDefault: z.boolean({ error: "Default must be true or false." }).optional(),
});

export const addressIdParamsSchema = z.object({
  id: z.coerce
    .number({ error: "Id must be a number." })
    .int("Id must be a whole number.")
    .min(1, "Id must be at least 1."),
});

export const productIdParamsSchema = z.object({
  productId: z.coerce
    .number({ error: "Product id must be a number." })
    .int("Product id must be a whole number.")
    .min(1, "Product id must be at least 1."),
});
