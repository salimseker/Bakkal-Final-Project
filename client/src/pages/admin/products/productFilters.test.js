import { describe, expect, test } from "vitest";
import { DEFAULT_PRODUCT_FILTERS, hasActiveFilters, readProductFilters, writeProductFilters } from "./productFilters.js";

describe("readProductFilters", () => {
  test("reads every filter from the URL", () => {
    const params = new URLSearchParams("q=+milk+&category=2&stock=low&active=false&page=3");

    expect(readProductFilters(params)).toEqual({ q: "milk", category: "2", stock: "low", active: "false", page: 3 });
  });

  test("falls back to the defaults for missing or broken values", () => {
    const params = new URLSearchParams("category=abc&stock=lots&active=maybe&page=-1");

    expect(readProductFilters(params)).toEqual(DEFAULT_PRODUCT_FILTERS);
  });
});

describe("writeProductFilters", () => {
  const filters = { ...DEFAULT_PRODUCT_FILTERS, q: "milk", page: 4 };

  test("goes back to page 1 when a filter changes and leaves defaults out", () => {
    expect(writeProductFilters(filters, { stock: "out" }).toString()).toBe("q=milk&stock=out");
  });

  test("keeps the other filters when only the page changes", () => {
    expect(writeProductFilters(filters, { page: 5 }).toString()).toBe("q=milk&page=5");
  });

  test("does not change the filters it was given", () => {
    writeProductFilters(filters, { q: "" });

    expect(filters.q).toBe("milk");
  });
});

describe("hasActiveFilters", () => {
  test("ignores the page", () => {
    expect(hasActiveFilters({ ...DEFAULT_PRODUCT_FILTERS, page: 3 })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_PRODUCT_FILTERS, active: "false" })).toBe(true);
  });
});
