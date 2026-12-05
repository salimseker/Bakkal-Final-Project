// zod schemas for the public catalog endpoints. Limits come from the API contract.

import { z } from "zod";

const MAX_PRICE_FILTER = 10_000_000;

// "?q=" or "?category=" with nothing after it means "no filter", not an error.
const optionalText = (schema) =>
  z.preprocess((value) => (typeof value === "string" && value.trim() === "" ? undefined : value), schema.optional());

const booleanFlag = z
  .enum(["true", "false"], { error: "Use true or false." })
  .transform((value) => value === "true")
  .optional();

const integerParam = (label, min, max) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} must be at most ${max}.`);

export const SORT_OPTIONS = ["newest", "price_asc", "price_desc", "name_asc"];

export const listProductsQuerySchema = z.object({
  category: optionalText(z.string().trim().max(60, "Category must be at most 60 characters.")),
  q: optionalText(
    z
      .string()
      .trim()
      .min(1, "Search must be at least 1 character.")
      .max(50, "Search must be at most 50 characters."),
  ),
  sort: z.enum(SORT_OPTIONS, { error: `Sort must be one of: ${SORT_OPTIONS.join(", ")}.` }).default("newest"),
  onSale: booleanFlag,
  inStock: booleanFlag,
  minPrice: integerParam("Minimum price", 0, MAX_PRICE_FILTER).optional(),
  maxPrice: integerParam("Maximum price", 0, MAX_PRICE_FILTER).optional(),
  page: integerParam("Page", 1, Number.MAX_SAFE_INTEGER).default(1),
  limit: integerParam("Limit", 1, 48).default(12),
});

export const productIdParamsSchema = z.object({
  id: integerParam("Product id", 1, Number.MAX_SAFE_INTEGER),
});
