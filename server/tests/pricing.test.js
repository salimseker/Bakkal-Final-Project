import { describe, expect, test } from "vitest";
import { calculateDeliveryFee, calculateDiscount, calculateSubtotal, calculateTotals } from "../src/services/pricing.js";

describe("calculateSubtotal", () => {
  test("adds unit price times quantity for every line", () => {
    const lines = [
      { unitPrice: 4250, quantity: 2 },
      { unitPrice: 1000, quantity: 3 },
    ];
    expect(calculateSubtotal(lines)).toBe(11500);
  });

  test("an empty list is 0", () => {
    expect(calculateSubtotal([])).toBe(0);
  });
});

describe("calculateDeliveryFee", () => {
  test.each([
    [1, 2990],
    [15000, 2990],
    [39999, 2990],
    [40000, 0],
    [40001, 0],
    [0, 0],
  ])("subtotal %i has a delivery fee of %i", (subtotal, fee) => {
    expect(calculateDeliveryFee(subtotal)).toBe(fee);
  });
});

describe("calculateTotals", () => {
  test("wireframe example: 29 040 - 2 904 + 2 990 = 29 126", () => {
    expect(calculateTotals({ subtotal: 29040, discount: 2904 })).toEqual({
      subtotal: 29040,
      discount: 2904,
      deliveryFee: 2990,
      total: 29126,
    });
  });

  test("the discount is optional", () => {
    expect(calculateTotals({ subtotal: 20000 })).toEqual({
      subtotal: 20000,
      discount: 0,
      deliveryFee: 2990,
      total: 22990,
    });
  });

  test("free delivery from 40 000", () => {
    expect(calculateTotals({ subtotal: 40000 }).total).toBe(40000);
  });

  test("the delivery rule uses the subtotal before the coupon", () => {
    // 42 000 is free delivery even though 42 000 - 10 000 would be under 40 000.
    expect(calculateTotals({ subtotal: 42000, discount: 10000 })).toMatchObject({
      deliveryFee: 0,
      total: 32000,
    });
  });
});

describe("calculateDiscount", () => {
  test("percent: floor(subtotal x value / 100) (wireframe: 10 % of 29 040 = 2 904)", () => {
    expect(calculateDiscount({ type: "percent", value: 10 }, 29040)).toBe(2904);
  });

  test("percent rounds down to a whole kurus", () => {
    expect(calculateDiscount({ type: "percent", value: 10 }, 12345)).toBe(1234); // 1 234.5
    expect(calculateDiscount({ type: "percent", value: 33 }, 100)).toBe(33);
    expect(calculateDiscount({ type: "percent", value: 1 }, 99)).toBe(0);
  });

  test("fixed: the value", () => {
    expect(calculateDiscount({ type: "fixed", value: 5000 }, 40000)).toBe(5000);
  });

  test("fixed: never more than the subtotal", () => {
    expect(calculateDiscount({ type: "fixed", value: 5000 }, 3000)).toBe(3000);
  });

  test("a zero subtotal gives no discount", () => {
    expect(calculateDiscount({ type: "percent", value: 50 }, 0)).toBe(0);
    expect(calculateDiscount({ type: "fixed", value: 5000 }, 0)).toBe(0);
  });
});
