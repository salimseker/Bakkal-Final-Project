// Sends the order from the checkout page and handles every answer:
//   201                  → empty the cart, success toast, go to /orders/:id
//   409 OUT_OF_STOCK     → back to the cart, which lists the products concerned
//   400 COUPON_INVALID   → remove the coupon and explain it on the page
//   400 BELOW_MINIMUM_ORDER, 404 (address), anything else → message on the page
// A second click while the order is being sent does nothing.
//   const { place, isPlacing, error } = usePlaceOrder({ onAddressMissing: reload });

import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { placeOrder } from "../api/orders.js";
import { useCartStore } from "../store/cartStore.js";
import { stockProblemsNotice } from "../utils/cartPageNotice.js";
import { couponErrorMessage } from "./useCoupon.js";
import { useToast } from "./useToast.js";

const NOT_FOUND_STATUS = 404;

function pageError(error, couponCode) {
  switch (error.code) {
    case "COUPON_INVALID":
      return {
        title: couponCode ? `Coupon ${couponCode} could not be used` : "Your coupon could not be used",
        message: `${couponErrorMessage(error)} We removed it from your order: check the new total and place the order again.`,
      };
    case "BELOW_MINIMUM_ORDER":
      return { title: "Your order is below the minimum", message: error.message };
    default:
      if (error.status === NOT_FOUND_STATUS) {
        return {
          title: "This address no longer exists",
          message: "Please choose another delivery address or add a new one.",
        };
      }
      return { title: "Could not place your order", message: error.message };
  }
}

export function usePlaceOrder({ onAddressMissing } = {}) {
  const navigate = useNavigate();
  const toast = useToast();
  const clearCart = useCartStore((state) => state.clear);
  const setCouponCode = useCartStore((state) => state.setCouponCode);
  const isSendingRef = useRef(false);
  const [isPlacing, setIsPlacing] = useState(false);
  const [error, setError] = useState(null);

  function handleFailure(failure, couponCode) {
    if (failure.code === "OUT_OF_STOCK") {
      navigate("/cart", { state: { notice: stockProblemsNotice(failure.details ?? []) } });
      return;
    }
    if (failure.code === "COUPON_INVALID") setCouponCode(null);
    if (failure.status === NOT_FOUND_STATUS) onAddressMissing?.();
    setError(pageError(failure, couponCode));
  }

  async function place(order) {
    if (isSendingRef.current) return;
    isSendingRef.current = true;
    setIsPlacing(true);
    setError(null);
    try {
      const created = await placeOrder(order);
      clearCart();
      toast.success(`Thank you! Your order #${created.id} was placed.`);
      navigate(`/orders/${created.id}`, { replace: true });
    } catch (failure) {
      isSendingRef.current = false;
      setIsPlacing(false);
      handleFailure(failure, order.couponCode);
    }
  }

  return { place, isPlacing, error, clearError: () => setError(null) };
}
