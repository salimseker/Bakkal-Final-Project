// Admin statistics (API.md §5 "Statistics"). Loaders return the envelope for useApi.
// Every function throws ApiError on failure.

import { toQueryString } from "../catalog.js";
import { request } from "../http.js";

const STATS_PATH = "/api/admin/stats";

/** GET /api/admin/stats/summary → { data: { todayRevenue, todayOrders, waitingOrders, lowStockProducts } } */
export function getStatsSummary({ signal } = {}) {
  return request(`${STATS_PATH}/summary`, { signal });
}

/** GET /api/admin/stats/revenue → { data: [{ date, revenue, orders }] }, oldest first, zero-filled. */
export function getRevenue({ days } = {}, { signal } = {}) {
  return request(`${STATS_PATH}/revenue${toQueryString({ days })}`, { signal });
}

/** GET /api/admin/stats/top-products → { data: [{ productId, name, unitsSold }] }, best seller first. */
export function getTopProducts({ days, limit } = {}, { signal } = {}) {
  return request(`${STATS_PATH}/top-products${toQueryString({ days, limit })}`, { signal });
}
