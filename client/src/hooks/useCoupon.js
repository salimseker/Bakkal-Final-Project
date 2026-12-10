// The coupon of the cart page. The applied code lives in the cart store; this
// hook checks it with POST /api/coupons/validate when the page opens and again
// when the subtotal changes (after a short pause), because a coupon can stop
// being valid (minimum order, expiry). An invalid coupon is removed with a notice.
//   const { coupon, isChecking, error, notice, apply, remove } =
//     useCoupon({ subtotal, canUseCoupons: Boolean(user) });
// `coupon` is { code, type, value } (discount is recomputed for the current
// subtotal by utils/cartTotals.js) or null.

import { useEffect, useState } from "react";
import { validateCoupon } from "../api/cart.js";
import { useCartStore } from "../store/cartStore.js";
import { COUPON_CHECK_DEBOUNCE_MS } from "../utils/constants.js";
import { useDebouncedValue } from "./useDebouncedValue.js";

const COUPON_INVALID = "COUPON_INVALID";

/** Readable reason of a failed coupon check (the server writes one per reason). */
export function couponErrorMessage(error) {
  if (error?.code === COUPON_INVALID) return error.details?.[0]?.message ?? error.message;
  return error?.message ?? "Could not check the coupon. Please try again.";
}

export function useCoupon({ subtotal, canUseCoupons }) {
  const couponCode = useCartStore((state) => state.couponCode);
  const setCouponCode = useCartStore((state) => state.setCouponCode);
  const checkedSubtotal = useDebouncedValue(subtotal, COUPON_CHECK_DEBOUNCE_MS);
  // Last answer: { code, subtotal, coupon, error }.
  const [checked, setChecked] = useState(null);
  const [notice, setNotice] = useState(null);

  const activeCode = canUseCoupons ? couponCode : null;
  const isForActiveCode = checked !== null && checked.code === activeCode;
  const isFresh = isForActiveCode && checked.subtotal === checkedSubtotal;

  useEffect(() => {
    if (!activeCode || isFresh) return undefined;

    const controller = new AbortController();
    validateCoupon({ code: activeCode, subtotal: checkedSubtotal }, { signal: controller.signal })
      .then((coupon) => {
        if (controller.signal.aborted) return;
        setChecked({ code: activeCode, subtotal: checkedSubtotal, coupon, error: null });
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === "AbortError") return;
        if (error?.code === COUPON_INVALID) {
          setCouponCode(null);
          setNotice(`Coupon ${activeCode} was removed: ${couponErrorMessage(error)}`);
          return;
        }
        setChecked({ code: activeCode, subtotal: checkedSubtotal, coupon: null, error });
      });

    return () => controller.abort();
  }, [activeCode, checkedSubtotal, isFresh, setCouponCode]);

  /** Applies a typed code. Resolves to null on success or to the message to show. */
  async function apply(rawCode) {
    setNotice(null);
    try {
      const coupon = await validateCoupon({ code: rawCode.trim(), subtotal });
      setChecked({ code: coupon.code, subtotal, coupon, error: null });
      setCouponCode(coupon.code);
      return null;
    } catch (error) {
      return couponErrorMessage(error);
    }
  }

  function remove() {
    setNotice(null);
    setCouponCode(null);
  }

  return {
    code: activeCode,
    coupon: isForActiveCode ? checked.coupon : null,
    isChecking: Boolean(activeCode) && !isFresh,
    error: isFresh ? checked.error : null,
    notice,
    apply,
    remove,
  };
}
