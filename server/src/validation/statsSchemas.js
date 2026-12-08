// zod schemas for the dashboard statistics. Limits come from the API contract.

import { z } from "zod";

const integerParam = (label, min, max) =>
  z.coerce
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} must be at most ${max}.`);

const days = integerParam("Days", 1, 30).default(7);

export const revenueQuerySchema = z.object({ days });

export const topProductsQuerySchema = z.object({
  days,
  limit: integerParam("Limit", 1, 10).default(5),
});
