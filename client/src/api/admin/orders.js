// Admin order endpoints (API.md §5 "Orders"). Loaders return the envelope
// ({ data, meta }) for useApi. Every function throws ApiError on failure.

import { toQueryString } from "../catalog.js";
import { request } from "../http.js";

const ORDERS_PATH = "/api/admin/orders";

/**
 * GET /api/admin/orders: newest first. `q` is an order number. meta has
 * page, limit, total, totalPages and statusCounts (all orders, not only this page).
 */
export function listAdminOrders({ status, q, page, limit } = {}, { signal } = {}) {
  const query = toQueryString({ status, q, page, limit });
  return request(`${ORDERS_PATH}${query}`, { signal });
}

/** GET /api/admin/orders/:id → { data: Order } with customer and history[].changedBy. */
export function getAdminOrder(id, { signal } = {}) {
  return request(`${ORDERS_PATH}/${encodeURIComponent(id)}`, { signal });
}

/**
 * PATCH /api/admin/orders/:id/status → the updated Order.
 * 409 INVALID_STATUS_CHANGE when the move is not allowed (e.g. someone else moved it first).
 */
export async function changeOrderStatus(id, status) {
  const { data } = await request(`${ORDERS_PATH}/${id}/status`, { method: "PATCH", body: { status } });
  return data;
}
