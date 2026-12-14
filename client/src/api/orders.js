// Customer order endpoints (/api/orders). Each function throws ApiError.

import { request } from "./http.js";

/**
 * POST /api/orders. Only ids and quantities are sent: the server takes the
 * prices from the catalog. Returns the new Order.
 * Errors: 409 OUT_OF_STOCK (details: [{ productId, name, requested, available }]),
 * 400 BELOW_MINIMUM_ORDER, 400 COUPON_INVALID, 404 NOT_FOUND (address).
 */
export async function placeOrder({ items, addressId, paymentMethod, couponCode, note }) {
  const { data } = await request("/api/orders", {
    method: "POST",
    body: {
      items: items.map(({ productId, quantity }) => ({ productId, quantity })),
      addressId,
      paymentMethod,
      ...(couponCode ? { couponCode } : {}),
      ...(note ? { note } : {}),
    },
  });
  return data;
}

function toQueryString({ status, page, limit }) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  if (limit) params.set("limit", String(limit));
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** GET /api/orders: `status` is "active" or "past". Returns the envelope { data, meta }. */
export function listOrders({ status, page = 1, limit } = {}, { signal } = {}) {
  return request(`/api/orders${toQueryString({ status, page, limit })}`, { signal });
}

/** GET /api/orders/:id. Another customer's order is a 404 too. */
export async function getOrder(id, { signal } = {}) {
  const { data } = await request(`/api/orders/${id}`, { signal });
  return data;
}
