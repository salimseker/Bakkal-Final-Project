import { describe, expect, test } from "vitest";
import { balancedColumns } from "./balancedColumns.js";

describe("balancedColumns", () => {
  test("uses one row while the items fit", () => {
    expect(balancedColumns(8, 8)).toBe(8);
    expect(balancedColumns(5, 8)).toBe(5);
  });

  test("spreads the items evenly when they need more rows", () => {
    expect(balancedColumns(9, 8)).toBe(5); // 5 + 4, not 8 + 1
    expect(balancedColumns(9, 4)).toBe(3); // 3 + 3 + 3, not 4 + 4 + 1
    expect(balancedColumns(10, 4)).toBe(4); // 4 + 4 + 2
    expect(balancedColumns(16, 8)).toBe(8);
  });

  test("falls back to the maximum without items", () => {
    expect(balancedColumns(0, 8)).toBe(8);
  });
});
