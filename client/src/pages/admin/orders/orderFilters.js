// Filters of the admin order list, kept in the URL so the back button and
// bookmarks restore the view: /admin/orders?status=received&q=1042&page=2
// Default values are left out of the URL.

import { ORDER_STATUS } from "../../../components/ui/index.js";

export const ALL_STATUSES = "all";
export const DEFAULT_ORDER_FILTERS = Object.freeze({ status: ALL_STATUSES, q: "", page: 1 });

const POSITIVE_INTEGER = /^[1-9]\d*$/;

/** "#1042", " 1042 " → "1042"; null when it is not an order number. */
export function parseOrderNumber(text) {
  const digits = text.trim().replace(/^#/, "");
  return POSITIVE_INTEGER.test(digits) ? digits : null;
}

/** URLSearchParams → filters; unknown or broken values fall back to the defaults. */
export function readOrderFilters(searchParams) {
  const status = searchParams.get("status");
  const page = searchParams.get("page") ?? "";
  return {
    status: Object.hasOwn(ORDER_STATUS, status ?? "") ? status : ALL_STATUSES,
    q: parseOrderNumber(searchParams.get("q") ?? "") ?? "",
    page: POSITIVE_INTEGER.test(page) ? Number(page) : DEFAULT_ORDER_FILTERS.page,
  };
}

/** New URLSearchParams with `changes`; any change except the page goes back to page 1. */
export function writeOrderFilters(filters, changes) {
  const isPageChange = Object.keys(changes).every((key) => key === "page");
  const next = { ...filters, ...changes, page: isPageChange ? changes.page : DEFAULT_ORDER_FILTERS.page };
  const entries = Object.entries(next)
    .filter(([key, value]) => String(value) !== String(DEFAULT_ORDER_FILTERS[key]))
    .map(([key, value]) => [key, String(value)]);
  return new URLSearchParams(entries);
}

/** Filters → query of GET /api/admin/orders ("all" means no status filter). */
export function toOrderQuery(filters, limit) {
  return {
    status: filters.status === ALL_STATUSES ? undefined : filters.status,
    q: filters.q,
    page: filters.page,
    limit,
  };
}
