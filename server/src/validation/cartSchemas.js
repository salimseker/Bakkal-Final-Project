// zod schema for POST /api/cart/validate. Limits come from the API contract.

import { z } from "zod";
import { MAX_ITEM_QUANTITY, MIN_ITEM_QUANTITY } from "../config/businessRules.js";

const MAX_CART_ITEMS = 50;

const cartItemSchema = z.object({
  productId: z
    .number({ error: "Product id must be a number." })
    .int("Product id must be a whole number.")
    .min(1, "Product id must be at least 1."),
  quantity: z
    .number({ error: "Quantity must be a number." })
    .int("Quantity must be a whole number.")
    .min(MIN_ITEM_QUANTITY, `Quantity must be at least ${MIN_ITEM_QUANTITY}.`)
    .max(MAX_ITEM_QUANTITY, `Quantity must be at most ${MAX_ITEM_QUANTITY}.`),
  // The effective price the client last saw, in kurus. Only used to spot a price change.
  price: z
    .number({ error: "Price must be a number." })
    .int("Price must be a whole number.")
    .min(0, "Price must not be negative."),
});

export const cartValidateBodySchema = z.object({
  items: z
    .array(cartItemSchema, { error: "Items must be a list." })
    .min(1, "The cart has no items.")
    .max(MAX_CART_ITEMS, `A cart can have at most ${MAX_CART_ITEMS} items.`)
    .refine(
      (items) => new Set(items.map((item) => item.productId)).size === items.length,
      "Each product can appear only once.",
    ),
});
