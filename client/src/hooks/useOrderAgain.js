// "Order again" on the order page: checks the order's items with
// POST /api/cart/validate (today's prices and stock), adds the ones that can
// still be bought to the cart, and opens the cart with a notice for the rest.
//   const { orderAgain, isBusy, error } = useOrderAgain();
//   <Button onClick={() => orderAgain(order)} isLoading={isBusy}>Order again</Button>

import { useRef, useState } from "react";
import { useNavigate } from "react-router";
import { validateCart } from "../api/cart.js";
import { useCartStore } from "../store/cartStore.js";
import { orderAgainNotice } from "../utils/cartPageNotice.js";

/** The order's items in the shape the cart check expects. */
function toCartLines(items) {
  return items.map(({ productId, quantity, unitPrice }) => ({ productId, quantity, price: unitPrice }));
}

export function useOrderAgain() {
  const navigate = useNavigate();
  const isBusyRef = useRef(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState(null);

  async function orderAgain(order) {
    if (isBusyRef.current) return;
    isBusyRef.current = true;
    setIsBusy(true);
    setError(null);
    try {
      const { items: lines } = await validateCart(toCartLines(order.items));
      const available = lines.filter((line) => line.product && line.quantity > 0);
      available.forEach((line) => useCartStore.getState().add(line.product, line.quantity));
      // A full cart (50 products) may refuse some, so count what is really in it.
      const inCart = new Set(useCartStore.getState().items.map((item) => item.productId));
      const addedCount = available.filter((line) => inCart.has(line.productId)).length;
      navigate("/cart", { state: { notice: orderAgainNotice(lines, order.items, addedCount) } });
    } catch (failure) {
      setError(failure);
      isBusyRef.current = false;
      setIsBusy(false);
    }
  }

  return { orderAgain, isBusy, error };
}
