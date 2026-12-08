// zod schemas for the order endpoints (customer and admin). Limits come from the API contract.
// Prices are deliberately NOT part of the schema: zod drops unknown fields, so a price sent
// by the client never reaches the order service.

import { z } from "zod";
import {
  MAX_ITEM_QUANTITY,
  MAX_ORDER_NOTE_LENGTH,
  MIN_ITEM_QUANTITY,
  ORDER_STATUSES,
  PAYMENT_METHODS,
} from "../config/businessRules.js";

const MAX_ORDER_ITEMS = 50;

const emptyToUndefined = (value) => (typeof value === "string" && value.trim() === "" ? undefined : value);

const orderItemSchema = z.object({
  productId: z
    .number({ error: "Product id must be a number." })
    .int("Product id must be a whole number.")
    .min(1, "Product id must be at least 1."),
  quantity: z
    .number({ error: "Quantity must be a number." })
    .int("Quantity must be a whole number.")
    .min(MIN_ITEM_QUANTITY, `Quantity must be at least ${MIN_ITEM_QUANTITY}.`)
    .max(MAX_ITEM_QUANTITY, `Quantity must be at most ${MAX_ITEM_QUANTITY}.`),
});

const DEFAULT_PAGE_SIZE = 12;
const MAX_PAGE_SIZE = 48;

const integerParam = (label, min, max) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} must be at most ${max}.`);

/** Query of GET /api/orders. */
export const listOrdersQuerySchema = z.object({
  // "?status=" with nothing after it means "no filter".
  status: z.preprocess(emptyToUndefined, z.enum(["active", "past"], { error: "Use active or past." }).optional()),
  page: integerParam("Page", 1, Number.MAX_SAFE_INTEGER).default(1),
  limit: integerParam("Limit", 1, MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export const orderIdParamsSchema = z.object({
  id: integerParam("Order id", 1, Number.MAX_SAFE_INTEGER),
});

const statusEnum = z.enum(ORDER_STATUSES, { error: `Status must be one of: ${ORDER_STATUSES.join(", ")}.` });

/** Query of GET /api/admin/orders. */
export const adminOrdersQuerySchema = z.object({
  status: z.preprocess(emptyToUndefined, statusEnum.optional()),
  // The search box takes an order number.
  q: z.preprocess(emptyToUndefined, integerParam("Order number", 1, Number.MAX_SAFE_INTEGER).optional()),
  page: integerParam("Page", 1, Number.MAX_SAFE_INTEGER).default(1),
  limit: integerParam("Limit", 1, MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

/** Body of PATCH /api/admin/orders/:id/status. */
export const orderStatusBodySchema = z.object({ status: statusEnum });

/** Body of POST /api/orders. */
export const placeOrderBodySchema = z.object({
  items: z
    .array(orderItemSchema, { error: "Items must be a list." })
    .min(1, "The order has no items.")
    .max(MAX_ORDER_ITEMS, `An order can have at most ${MAX_ORDER_ITEMS} items.`)
    .refine(
      (items) => new Set(items.map((item) => item.productId)).size === items.length,
      "Each product can appear only once.",
    ),
  addressId: z
    .number({ error: "Choose a delivery address." })
    .int("Choose a delivery address.")
    .min(1, "Choose a delivery address."),
  paymentMethod: z.enum(PAYMENT_METHODS, { error: `Payment method must be one of: ${PAYMENT_METHODS.join(", ")}.` }),
  // An empty coupon box or note means "none".
  couponCode: z.preprocess(
    emptyToUndefined,
    z.string({ error: "Coupon code must be text." }).trim().max(40, "Coupon code is too long.").optional(),
  ),
  note: z.preprocess(
    emptyToUndefined,
    z
      .string({ error: "Note must be text." })
      .trim()
      .max(MAX_ORDER_NOTE_LENGTH, `Note must be at most ${MAX_ORDER_NOTE_LENGTH} characters.`)
      .optional(),
  ),
});
