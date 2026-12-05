// zod schemas for the admin product and category endpoints. Limits come from the API contract.

import { z } from "zod";
import { slugify } from "../utils/slugify.js";

const UNITS = ["piece", "kg", "g", "litre", "ml", "pack"];
const MAX_PRICE = 10_000_000;
const MAX_STOCK = 100_000;
const MAX_LOW_STOCK_THRESHOLD = 1000;

// A form field left empty arrives as "": for optional text that means "no value".
const emptyToNull = (value) => (typeof value === "string" && value.trim() === "" ? null : value);

const optionalText = (schema) => z.preprocess(emptyToNull, schema.nullable().default(null));

const integer = (label, min, max) =>
  z
    .number({ error: `${label} must be a whole number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} must be at most ${max}.`);

const httpUrl = z
  .string()
  .trim()
  .max(500, "Image URL must be at most 500 characters.")
  .refine((value) => {
    try {
      return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "Enter a valid http or https URL.");

/** Body of POST and PUT /api/admin/products. */
export const productBodySchema = z
  .object({
    name: z
      .string({ error: "Name is required." })
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(100, "Name must be at most 100 characters."),
    categoryId: integer("Category", 1, Number.MAX_SAFE_INTEGER),
    unit: z.enum(UNITS, { error: `Unit must be one of: ${UNITS.join(", ")}.` }),
    price: integer("Price", 1, MAX_PRICE),
    discountPrice: integer("Discount price", 1, MAX_PRICE).nullable().default(null),
    stock: integer("Stock", 0, MAX_STOCK),
    lowStockThreshold: integer("Low stock threshold", 0, MAX_LOW_STOCK_THRESHOLD).default(10),
    isActive: z.boolean({ error: "Active must be true or false." }).default(true),
    barcode: optionalText(
      z.string().trim().regex(/^\d{8,14}$/, "Barcode must be 8 to 14 digits."),
    ),
    brand: optionalText(z.string().trim().max(60, "Brand must be at most 60 characters.")),
    description: optionalText(
      z.string().trim().max(2000, "Description must be at most 2000 characters."),
    ),
    imageUrl: optionalText(httpUrl),
  })
  .refine((product) => product.discountPrice === null || product.discountPrice < product.price, {
    path: ["discountPrice"],
    error: "Discount price must be lower than the price.",
  });

/** Body of PATCH /api/admin/products/:id: quick restock or hide / show. */
export const productPatchSchema = z
  .object({
    stock: integer("Stock", 0, MAX_STOCK).optional(),
    isActive: z.boolean({ error: "Active must be true or false." }).optional(),
  })
  .refine((body) => body.stock !== undefined || body.isActive !== undefined, {
    error: "Send stock or isActive.",
  });

const flag = z.enum(["true", "false"], { error: "Use true or false." });

/** Query of GET /api/admin/products. */
export const adminProductsQuerySchema = z.object({
  q: z.preprocess(
    (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
    z
      .string()
      .trim()
      .min(1, "Search must be at least 1 character.")
      .max(50, "Search must be at most 50 characters.")
      .optional(),
  ),
  category: z.coerce
    .number({ error: "Category must be a category id." })
    .int("Category must be a category id.")
    .min(1, "Category must be a category id.")
    .optional(),
  stock: z.enum(["all", "low", "out"], { error: "Stock must be all, low or out." }).default("all"),
  active: z
    .union([z.literal("all"), flag], { error: "Active must be all, true or false." })
    .transform((value) => (value === "all" ? "all" : value === "true"))
    .default("all"),
  page: integerQuery("Page", 1, Number.MAX_SAFE_INTEGER, 1),
  limit: integerQuery("Limit", 1, 48, 12),
});

function integerQuery(label, min, max, fallback) {
  return z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} must be at most ${max}.`)
    .default(fallback);
}

export const idParamsSchema = z.object({
  id: z.coerce
    .number({ error: "Id must be a number." })
    .int("Id must be a whole number.")
    .min(1, "Id must be at least 1."),
});

/** Body of POST and PUT /api/admin/categories. The slug is generated from the name. */
export const categoryBodySchema = z
  .object({
    name: z
      .string({ error: "Name is required." })
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(40, "Name must be at most 40 characters."),
    icon: optionalText(z.string().trim().max(16, "Icon must be at most 16 characters.")),
  })
  .refine((category) => slugify(category.name) !== "", {
    path: ["name"],
    error: "Name must contain at least one letter or digit.",
  });

/** Params of GET /api/admin/barcode/:code. */
export const barcodeParamsSchema = z.object({
  code: z.string().regex(/^\d{8,14}$/, "Barcode must be 8 to 14 digits."),
});
