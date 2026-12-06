// zod schemas for coupons. Limits come from the API contract.

import { z } from "zod";

const MAX_PERCENT = 90;
const MAX_MONEY = 10_000_000; // kurus

/** Body of POST /api/coupons/validate. A code that does not exist is answered with COUPON_INVALID, not 400. */
export const validateCouponBodySchema = z.object({
  code: z
    .string({ error: "Coupon code is required." })
    .trim()
    .min(1, "Coupon code is required.")
    .max(40, "Coupon code is too long."),
  subtotal: z
    .number({ error: "Subtotal must be a number." })
    .int("Subtotal must be a whole number of kurus.")
    .min(0, "Subtotal must not be negative.")
    .max(100_000_000, "Subtotal is too large."),
});

/** Body of POST and PUT /api/admin/coupons. */
export const couponBodySchema = z
  .object({
    code: z
      .string({ error: "Code is required." })
      .trim()
      .regex(/^[A-Za-z0-9]{3,20}$/, "Code must be 3 to 20 letters or digits.")
      .transform((code) => code.toUpperCase()),
    type: z.enum(["percent", "fixed"], { error: "Type must be percent or fixed." }),
    value: z
      .number({ error: "Value must be a whole number." })
      .int("Value must be a whole number.")
      .min(1, "Value must be at least 1.")
      .max(MAX_MONEY, `Value must be at most ${MAX_MONEY}.`),
    minOrder: z
      .number({ error: "Minimum order must be a whole number of kurus." })
      .int("Minimum order must be a whole number of kurus.")
      .min(0, "Minimum order must not be negative.")
      .max(MAX_MONEY, `Minimum order must be at most ${MAX_MONEY}.`),
    expiresAt: z
      .iso.datetime({ offset: true, error: "Expiry must be a date and time like 2026-12-31T20:59:59.000Z." })
      .transform((value) => new Date(value).toISOString()),
    isActive: z.boolean({ error: "Active must be true or false." }).default(true),
  })
  .refine((coupon) => coupon.type !== "percent" || coupon.value <= MAX_PERCENT, {
    path: ["value"],
    error: `A percent coupon can give at most ${MAX_PERCENT} percent.`,
  });
