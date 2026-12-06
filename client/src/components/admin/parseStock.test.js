import { describe, expect, test } from "vitest";
import { MAX_STOCK, parseStock } from "./parseStock.js";

describe("parseStock", () => {
  test("accepts whole numbers from 0 to the maximum", () => {
    expect(parseStock(" 0 ")).toBe(0);
    expect(parseStock("42")).toBe(42);
    expect(parseStock(String(MAX_STOCK))).toBe(MAX_STOCK);
  });

  test("rejects empty, negative, decimal and too large values", () => {
    expect(parseStock("")).toBeNull();
    expect(parseStock("-1")).toBeNull();
    expect(parseStock("2.5")).toBeNull();
    expect(parseStock(String(MAX_STOCK + 1))).toBeNull();
  });
});
