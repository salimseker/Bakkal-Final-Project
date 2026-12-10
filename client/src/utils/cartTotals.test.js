import { describe, expect, test } from "vitest";
import { cartNotices } from "./cartNotices.js";
import { cartTotals, couponDiscount } from "./cartTotals.js";

describe("cartTotals", () => {
  test("below ₺400 the delivery fee is added and below ₺150 the minimum is missing", () => {
    expect(cartTotals({ subtotal: 10_000 })).toEqual({
      subtotal: 10_000,
      discount: 0,
      deliveryFee: 2_990,
      total: 12_990,
      meetsMinimum: false,
      missingForMinimum: 5_000,
      missingForFreeDelivery: 30_000,
    });
  });

  test("from ₺400 delivery is free; the rules use the subtotal before the coupon", () => {
    const totals = cartTotals({ subtotal: 40_000, coupon: { type: "fixed", value: 5_000 } });
    expect(totals).toMatchObject({ discount: 5_000, deliveryFee: 0, total: 35_000, meetsMinimum: true });
  });

  test("percent coupons round down and fixed coupons never exceed the subtotal", () => {
    expect(couponDiscount({ type: "percent", value: 10 }, 12_345)).toBe(1_234);
    expect(couponDiscount({ type: "fixed", value: 50_000 }, 20_000)).toBe(20_000);
    expect(couponDiscount(null, 20_000)).toBe(0);
  });
});

describe("cartNotices", () => {
  const previous = [
    { productId: 1, name: "Milk", price: 4_250, quantity: 2, stock: 9 },
    { productId: 2, name: "Bread", price: 1_500, quantity: 5, stock: 9 },
    { productId: 3, name: "Tea", price: 9_900, quantity: 1, stock: 9 },
  ];

  test("writes one notice per issue", () => {
    const notices = cartNotices(
      [
        {
          productId: 1,
          requestedQuantity: 2,
          quantity: 2,
          product: { name: "Milk", effectivePrice: 4_500 },
          issues: ["PRICE_CHANGED"],
        },
        {
          productId: 2,
          requestedQuantity: 5,
          quantity: 3,
          product: { name: "Bread", effectivePrice: 1_500 },
          issues: ["QUANTITY_REDUCED"],
        },
        { productId: 3, requestedQuantity: 1, quantity: 0, product: null, issues: ["UNAVAILABLE"] },
        { productId: 4, requestedQuantity: 1, quantity: 0, product: { name: "Eggs" }, issues: ["OUT_OF_STOCK"] },
      ],
      previous,
    );
    expect(notices.map((notice) => notice.text)).toEqual([
      "The price of Milk changed from ₺42,50 to ₺45,00.",
      "Only 3 of Bread left, so the quantity went from 5 to 3.",
      "Tea is no longer sold and was removed from your cart.",
      "Eggs is out of stock and was removed from your cart.",
    ]);
  });

  test("a removed line gets no price notice", () => {
    const notices = cartNotices(
      [{ productId: 3, requestedQuantity: 1, quantity: 0, product: { name: "Tea", effectivePrice: 9_000 }, issues: ["PRICE_CHANGED", "OUT_OF_STOCK"] }],
      previous,
    );
    expect(notices.map((notice) => notice.issue)).toEqual(["OUT_OF_STOCK"]);
  });

  test("lines without issues give no notice", () => {
    expect(
      cartNotices([{ productId: 1, requestedQuantity: 2, quantity: 2, product: {}, issues: [] }], previous),
    ).toEqual([]);
  });
});
