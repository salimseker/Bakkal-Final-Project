// Filters of the admin product list, kept in the URL so a filtered view can be
// bookmarked, shared and restored with the back button:
//   /admin/products?q=milk&category=2&stock=low&active=false&page=3
// Default values are left out of the URL.

export const STOCK_FILTER_OPTIONS = Object.freeze([
  { value: "all", label: "All stock" },
  { value: "low", label: "Low stock (incl. out)" },
  { value: "out", label: "Out of stock" },
]);

export const ACTIVE_FILTER_OPTIONS = Object.freeze([
  { value: "all", label: "Visible and hidden" },
  { value: "true", label: "Visible only" },
  { value: "false", label: "Hidden only" },
]);

export const DEFAULT_PRODUCT_FILTERS = Object.freeze({
  q: "",
  category: "",
  stock: "all",
  active: "all",
  page: 1,
});

const POSITIVE_INTEGER = /^[1-9]\d*$/;

function oneOf(options, value, fallback) {
  return options.some((option) => option.value === value) ? value : fallback;
}

function positiveIntegerOr(value, fallback) {
  return POSITIVE_INTEGER.test(value ?? "") ? value : fallback;
}

/** URLSearchParams → filters; unknown or broken values fall back to the defaults. */
export function readProductFilters(searchParams) {
  const page = positiveIntegerOr(searchParams.get("page"), null);
  return {
    q: (searchParams.get("q") ?? "").trim(),
    category: positiveIntegerOr(searchParams.get("category"), DEFAULT_PRODUCT_FILTERS.category),
    stock: oneOf(STOCK_FILTER_OPTIONS, searchParams.get("stock"), DEFAULT_PRODUCT_FILTERS.stock),
    active: oneOf(ACTIVE_FILTER_OPTIONS, searchParams.get("active"), DEFAULT_PRODUCT_FILTERS.active),
    page: page ? Number(page) : DEFAULT_PRODUCT_FILTERS.page,
  };
}

/**
 * New URLSearchParams with `changes` applied. Changing any filter other than
 * the page goes back to page 1, because the old page may no longer exist.
 */
export function writeProductFilters(filters, changes) {
  const isPageChange = Object.keys(changes).every((key) => key === "page");
  const next = { ...filters, ...changes, page: isPageChange ? changes.page : DEFAULT_PRODUCT_FILTERS.page };
  const entries = Object.entries(next)
    .filter(([key, value]) => String(value) !== String(DEFAULT_PRODUCT_FILTERS[key]))
    .map(([key, value]) => [key, String(value)]);
  return new URLSearchParams(entries);
}

/** True when any filter (not the page) differs from its default. */
export function hasActiveFilters(filters) {
  return ["q", "category", "stock", "active"].some((key) => filters[key] !== DEFAULT_PRODUCT_FILTERS[key]);
}
