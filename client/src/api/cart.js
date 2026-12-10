// Cart and coupon checks (API.md §3 and §4). Both throw ApiError on failure.

import { request } from "./http.js";

/**
 * POST /api/cart/validate: the server compares the cart with the catalog.
 * `items` are cart store lines; only id, quantity and the price last seen are sent.
 * Returns { items: [{ productId, requestedQuantity, quantity, product, issues }], summary }.
 */
export async function validateCart(items, { signal } = {}) {
  const { data } = await request("/api/cart/validate", {
    method: "POST",
    body: {
      items: items.map(({ productId, quantity, price }) => ({ productId, quantity, price })),
    },
    signal,
  });
  return data;
}

/**
 * POST /api/coupons/validate (customers only). Returns { code, type, value, discount }.
 * An unusable code throws ApiError COUPON_INVALID with details[0].reason.
 */
export async function validateCoupon({ code, subtotal }, { signal } = {}) {
  const { data } = await request("/api/coupons/validate", {
    method: "POST",
    body: { code, subtotal },
    signal,
  });
  return data;
}
