// Product list filters live in the URL so a filtered list can be shared,
// bookmarked and restored with Back. Prices are lira in the URL ("?minPrice=20")
// and kuruş for the API. Bad values in a hand-typed URL are dropped instead of
// being sent to the server, which would answer 400.

import {
  CATEGORY_SLUG_MAX_LENGTH,
  DEFAULT_PAGE_SIZE,
  DEFAULT_PRODUCT_SORT,
  MAX_PRICE_FILTER,
  PRODUCT_SORTS,
  SEARCH_MAX_LENGTH,
} from "./constants.js";
import { kurusToLira, liraToKurus } from "./money.js";

const SORT_VALUES = new Set(PRODUCT_SORTS.map((sort) => sort.value));

export const EMPTY_FILTERS = Object.freeze({
  category: "",
  q: "",
  sort: DEFAULT_PRODUCT_SORT,
  onSale: false,
  inStock: false,
  minPrice: null,
  maxPrice: null,
  page: 1,
});

function parseText(value, maxLength) {
  return (value ?? "").trim().slice(0, maxLength);
}

/** "12.5" → 12.5 lira; null when empty, not a number, negative or over the limit. */
export function parsePrice(value) {
  const text = (value ?? "").trim();
  const kurus = liraToKurus(text);
  if (kurus === null || kurus > MAX_PRICE_FILTER) return null;
  return kurusToLira(kurus);
}

function parsePage(value) {
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 ? page : 1;
}

/** URLSearchParams → filters object with safe values (see EMPTY_FILTERS). */
export function parseFilters(searchParams) {
  const sort = searchParams.get("sort");
  return {
    category: parseText(searchParams.get("category"), CATEGORY_SLUG_MAX_LENGTH),
    q: parseText(searchParams.get("q"), SEARCH_MAX_LENGTH),
    sort: SORT_VALUES.has(sort) ? sort : DEFAULT_PRODUCT_SORT,
    onSale: searchParams.get("onSale") === "true",
    inStock: searchParams.get("inStock") === "true",
    minPrice: parsePrice(searchParams.get("minPrice")),
    maxPrice: parsePrice(searchParams.get("maxPrice")),
    page: parsePage(searchParams.get("page")),
  };
}

/** Filters → URL params, leaving out everything that equals the default. */
export function toSearchParams(filters) {
  const searchParams = new URLSearchParams();
  if (filters.category) searchParams.set("category", filters.category);
  if (filters.q) searchParams.set("q", filters.q);
  if (filters.sort && filters.sort !== DEFAULT_PRODUCT_SORT) searchParams.set("sort", filters.sort);
  if (filters.onSale) searchParams.set("onSale", "true");
  if (filters.inStock) searchParams.set("inStock", "true");
  if (filters.minPrice !== null) searchParams.set("minPrice", String(filters.minPrice));
  if (filters.maxPrice !== null) searchParams.set("maxPrice", String(filters.maxPrice));
  if (filters.page > 1) searchParams.set("page", String(filters.page));
  return searchParams;
}

/** Filters → query for GET /api/products (prices in kuruş). */
export function toApiQuery(filters, limit = DEFAULT_PAGE_SIZE) {
  return {
    category: filters.category,
    q: filters.q,
    sort: filters.sort,
    onSale: filters.onSale,
    inStock: filters.inStock,
    minPrice: liraToKurus(filters.minPrice),
    maxPrice: liraToKurus(filters.maxPrice),
    page: filters.page,
    limit,
  };
}

/** Returns new filters with `changes` applied; any change except `page` goes back to page 1. */
export function updateFilters(filters, changes) {
  const isPageChange = Object.keys(changes).every((key) => key === "page");
  return { ...filters, ...changes, page: isPageChange ? changes.page : 1 };
}

/** True when anything narrows the list (sort and page do not count). */
export function hasActiveFilters(filters) {
  return Boolean(
    filters.category ||
      filters.q ||
      filters.onSale ||
      filters.inStock ||
      filters.minPrice !== null ||
      filters.maxPrice !== null,
  );
}
