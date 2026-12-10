// Checks the cart with POST /api/cart/validate when the cart page opens, puts
// the corrected lines into the cart store and returns one notice per change.
//   const { isChecking, error, notices, retry, dismissNotices } = useCartValidation();
// If the customer changes the cart while the check is running, the answer is
// thrown away and the cart is checked again, so no change is ever lost.

import { useCallback, useEffect, useState } from "react";
import { validateCart } from "../api/cart.js";
import { cartNotices } from "../utils/cartNotices.js";
import { useCartStore } from "../store/cartStore.js";

const INITIAL_STATE = Object.freeze({ isChecking: true, error: null, notices: [] });

export function useCartValidation() {
  const [state, setState] = useState(INITIAL_STATE);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const sentItems = useCartStore.getState().items;
    if (sentItems.length === 0) return undefined;

    const controller = new AbortController();
    validateCart(sentItems, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        if (useCartStore.getState().items !== sentItems) {
          setAttempt((count) => count + 1);
          return;
        }
        useCartStore.getState().replaceFromValidation(result.items);
        setState({ isChecking: false, error: null, notices: cartNotices(result.items, sentItems) });
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === "AbortError") return;
        setState((current) => ({ ...current, isChecking: false, error }));
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => {
    setState((current) => ({ ...current, isChecking: true, error: null }));
    setAttempt((count) => count + 1);
  }, []);

  const dismissNotices = useCallback(() => setState((current) => ({ ...current, notices: [] })), []);

  const isEmpty = useCartStore((store) => store.items.length === 0);
  return { ...state, isChecking: state.isChecking && !isEmpty, retry, dismissNotices };
}
