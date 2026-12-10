// Cart totals shown on the cart page, with the same rules as the server
// (server/src/services/pricing.js). The server recalculates everything when
// the order is placed; these numbers are only for display.
// All amounts are integer kuruş.

import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD, MIN_ORDER_AMOUNT } from "./constants.js";

/** Discount of a coupon ({ type, value }) on a subtotal; 0 without a coupon. */
export function couponDiscount(coupon, subtotal) {
  if (!coupon) return 0;
  if (coupon.type === "percent") return Math.floor((subtotal * coupon.value) / 100);
  return Math.min(coupon.value, subtotal);
}

/**
 * Totals of the cart. The delivery rule and the minimum use the subtotal
 * before the coupon.
 */
export function cartTotals({ subtotal, coupon = null }) {
  const discount = couponDiscount(coupon, subtotal);
  const deliveryFee = subtotal >= FREE_DELIVERY_THRESHOLD ? 0 : DELIVERY_FEE;
  return {
    subtotal,
    discount,
    deliveryFee,
    total: subtotal - discount + deliveryFee,
    meetsMinimum: subtotal >= MIN_ORDER_AMOUNT,
    missingForMinimum: Math.max(0, MIN_ORDER_AMOUNT - subtotal),
    missingForFreeDelivery: Math.max(0, FREE_DELIVERY_THRESHOLD - subtotal),
  };
}
