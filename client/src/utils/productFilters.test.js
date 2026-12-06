import { describe, expect, test } from "vitest";
import {
  EMPTY_FILTERS,
  hasActiveFilters,
  parseFilters,
  parsePrice,
  toApiQuery,
  toSearchParams,
  updateFilters,
} from "./productFilters.js";

function parse(query) {
  return parseFilters(new URLSearchParams(query));
}

describe("parseFilters", () => {
  test("returns the defaults for an empty URL", () => {
    expect(parse("")).toEqual(EMPTY_FILTERS);
  });

  test("reads every filter from the URL", () => {
    expect(parse("category=dairy-eggs&q=milk&sort=price_asc&onSale=true&inStock=true&minPrice=20&maxPrice=42.5&page=3")).toEqual({
      category: "dairy-eggs",
      q: "milk",
      sort: "price_asc",
      onSale: true,
      inStock: true,
      minPrice: 20,
      maxPrice: 42.5,
      page: 3,
    });
  });

  test("drops values the server would reject", () => {
    expect(parse("sort=cheapest&onSale=yes&minPrice=abc&maxPrice=-5&page=0")).toEqual(EMPTY_FILTERS);
    expect(parse("page=2.5").page).toBe(1);
    expect(parse("maxPrice=100001").maxPrice).toBeNull();
  });

  test("trims the search and cuts it to 50 characters", () => {
    expect(parse("q=%20%20milk%20").q).toBe("milk");
    expect(parse(`q=${"a".repeat(60)}`).q).toHaveLength(50);
  });
});

describe("parsePrice", () => {
  test("accepts lira with decimals and rejects bad text", () => {
    expect(parsePrice("12.5")).toBe(12.5);
    expect(parsePrice("0")).toBe(0);
    expect(parsePrice("")).toBeNull();
    expect(parsePrice("ten")).toBeNull();
  });
});

describe("toSearchParams", () => {
  test("leaves out default values", () => {
    expect(toSearchParams(EMPTY_FILTERS).toString()).toBe("");
  });

  test("round-trips through parseFilters", () => {
    const filters = { ...EMPTY_FILTERS, category: "bakery", onSale: true, minPrice: 10, page: 2 };
    expect(parseFilters(toSearchParams(filters))).toEqual(filters);
  });
});

describe("toApiQuery", () => {
  test("sends prices in kuruş and the page size", () => {
    const query = toApiQuery({ ...EMPTY_FILTERS, minPrice: 20, maxPrice: 42.5 });
    expect(query).toMatchObject({ minPrice: 2000, maxPrice: 4250, page: 1, limit: 12, sort: "newest" });
  });

  test("sends no price when there is none", () => {
    expect(toApiQuery(EMPTY_FILTERS)).toMatchObject({ minPrice: null, maxPrice: null });
  });
});

describe("updateFilters", () => {
  test("goes back to page 1 when a filter changes", () => {
    const filters = { ...EMPTY_FILTERS, page: 4 };
    expect(updateFilters(filters, { onSale: true })).toMatchObject({ onSale: true, page: 1 });
  });

  test("keeps the other filters when only the page changes", () => {
    const filters = { ...EMPTY_FILTERS, q: "tea" };
    expect(updateFilters(filters, { page: 3 })).toEqual({ ...filters, page: 3 });
  });

  test("does not change the original object", () => {
    const filters = { ...EMPTY_FILTERS };
    updateFilters(filters, { q: "milk" });
    expect(filters).toEqual(EMPTY_FILTERS);
  });
});

describe("hasActiveFilters", () => {
  test("ignores sort and page", () => {
    expect(hasActiveFilters({ ...EMPTY_FILTERS, sort: "name_asc", page: 2 })).toBe(false);
    expect(hasActiveFilters({ ...EMPTY_FILTERS, maxPrice: 0 })).toBe(true);
  });
});
