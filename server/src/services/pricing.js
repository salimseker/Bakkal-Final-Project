// Pure price calculations shared by the cart check and (later) the order service.
// Everything is integer kurus; nothing here touches the database.
//
//   subtotal    = sum of unit price x quantity
//   deliveryFee = 2 990, or 0 from a subtotal of 40 000 (the rule uses the subtotal BEFORE a coupon)
//   total       = subtotal - discount + deliveryFee

import { DELIVERY_FEE, FREE_DELIVERY_THRESHOLD } from "../config/businessRules.js";

/** @param {{ unitPrice: number, quantity: number }[]} lines */
export function calculateSubtotal(lines) {
  return lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
}

/** Nothing to deliver (subtotal 0) costs nothing; otherwise the flat fee unless the order is big enough. */
export function calculateDeliveryFee(subtotal) {
  if (subtotal <= 0 || subtotal >= FREE_DELIVERY_THRESHOLD) {
    return 0;
  }
  return DELIVERY_FEE;
}

/** @returns {{ subtotal: number, discount: number, deliveryFee: number, total: number }} */
export function calculateTotals({ subtotal, discount = 0 }) {
  const deliveryFee = calculateDeliveryFee(subtotal);
  return { subtotal, discount, deliveryFee, total: subtotal - discount + deliveryFee };
}

/**
 * Discount of a coupon on a subtotal, in kurus.
 *   percent: floor(subtotal x value / 100)
 *   fixed:   the value, but never more than the subtotal
 * @param {{ type: "percent" | "fixed", value: number }} coupon
 */
export function calculateDiscount(coupon, subtotal) {
  if (coupon.type === "percent") {
    return Math.floor((subtotal * coupon.value) / 100);
  }
  return Math.min(coupon.value, subtotal);
}
