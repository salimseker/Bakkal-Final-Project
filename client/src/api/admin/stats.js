// Admin statistics (API.md §5 "Statistics"). Loaders return the envelope for useApi.
// Every function throws ApiError on failure.

import { request } from "../http.js";

const STATS_PATH = "/api/admin/stats";

/** GET /api/admin/stats/summary → { data: { todayRevenue, todayOrders, waitingOrders, lowStockProducts } } */
export function getStatsSummary({ signal } = {}) {
  return request(`${STATS_PATH}/summary`, { signal });
}
