import { describe, expect, test } from "vitest";
import { parseOrderNumber, readOrderFilters, toOrderQuery, writeOrderFilters } from "./orderFilters.js";

describe("order filters", () => {
  test.each([
    ["1042", "1042"],
    [" #1042 ", "1042"],
    ["0", null],
    ["10a", null],
    ["", null],
  ])("reads the order number %j", (text, expected) => {
    expect(parseOrderNumber(text)).toBe(expected);
  });

  test("falls back to the defaults for unknown values", () => {
    expect(readOrderFilters(new URLSearchParams("status=lost&q=abc&page=-1"))).toEqual({
      status: "all",
      q: "",
      page: 1,
    });
  });

  test("keeps only non-default values and goes back to page 1 on a new filter", () => {
    const filters = { status: "received", q: "", page: 3 };

    expect(writeOrderFilters(filters, { page: 4 }).toString()).toBe("status=received&page=4");
    expect(writeOrderFilters(filters, { status: "all" }).toString()).toBe("");
  });

  test("sends no status for All", () => {
    expect(toOrderQuery({ status: "all", q: "7", page: 1 }, 20)).toEqual({
      status: undefined,
      q: "7",
      page: 1,
      limit: 20,
    });
  });
});
