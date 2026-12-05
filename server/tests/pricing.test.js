import { describe, expect, test } from "vitest";
import { calculateDeliveryFee, calculateSubtotal, calculateTotals } from "../src/services/pricing.js";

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
