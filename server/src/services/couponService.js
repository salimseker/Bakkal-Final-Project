// Coupon rules: one coupon per order, it must exist, be active, not expired, and the
// subtotal (before the coupon) must reach its minimum order. Placing an order (day 7)
// uses the same check, so the cart page and the order can never disagree.

import { ApiError } from "../utils/ApiError.js";
import { calculateDiscount } from "./pricing.js";

const MESSAGES = {
  NOT_FOUND: "This coupon code does not exist.",
  INACTIVE: "This coupon is no longer active.",
  EXPIRED: "This coupon has expired.",
};

function formatLira(kurus) {
  return (kurus / 100).toFixed(2);
}

function invalidCoupon(reason, message) {
  return new ApiError(400, "COUPON_INVALID", message, [{ field: "couponCode", message, reason }]);
}

export function createCouponService({ couponsRepo, now = () => new Date() }) {
  return {
    /**
     * Checks a coupon code against a subtotal.
     * @returns {{ code: string, type: string, value: number, discount: number }}
     * @throws {ApiError} 400 COUPON_INVALID with reason NOT_FOUND, INACTIVE, EXPIRED or MIN_ORDER
     */
    check(code, subtotal) {
      const coupon = couponsRepo.findByCode(code.trim().toUpperCase());

      if (!coupon) {
        throw invalidCoupon("NOT_FOUND", MESSAGES.NOT_FOUND);
      }
      if (!coupon.isActive) {
        throw invalidCoupon("INACTIVE", MESSAGES.INACTIVE);
      }
      if (new Date(coupon.expiresAt) <= now()) {
        throw invalidCoupon("EXPIRED", MESSAGES.EXPIRED);
      }
      if (subtotal < coupon.minOrder) {
        throw invalidCoupon(
          "MIN_ORDER",
          `This coupon needs an order of at least ${formatLira(coupon.minOrder)} TL.`,
        );
      }

      return {
        code: coupon.code,
        type: coupon.type,
        value: coupon.value,
        discount: calculateDiscount(coupon, subtotal),
      };
    },
  };
}
