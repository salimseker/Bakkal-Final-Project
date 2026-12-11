// Cart control for one product, used on product cards and the detail page:
// an "Add to cart" button, which becomes a QuantityStepper once the product is
// in the cart. Renders nothing for an out-of-stock product, and a note instead
// of the button when the cart is full. Focus moves between the button and the
// stepper so keyboard users never lose their place.

import { useEffect, useRef, useState } from "react";
import {
  maxQuantityFor,
  selectIsCartFull,
  selectQuantityOf,
  useCartStore,
} from "../../store/cartStore.js";
import { MAX_CART_ITEMS } from "../../utils/constants.js";
import { Button } from "../ui/index.js";
import QuantityStepper from "./QuantityStepper.jsx";
import "./AddToCart.css";

function statusText(name, quantity, max) {
  if (quantity === 0) return `${name} was removed from the cart.`;
  const limit = quantity >= max ? ` That is the most you can buy.` : "";
  return `${quantity} × ${name} in the cart.${limit}`;
}

export default function AddToCart({ product, size = "md" }) {
  const quantity = useCartStore(selectQuantityOf(product.id));
  const isCartFull = useCartStore(selectIsCartFull);
  const add = useCartStore((state) => state.add);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const [status, setStatus] = useState("");
  const addButtonRef = useRef(null);
  const increaseRef = useRef(null);
  const focusAfterChange = useRef(null);
  const max = maxQuantityFor(product.stock);
  const isInCart = quantity > 0;

  useEffect(() => {
    const target = focusAfterChange.current === "stepper" ? increaseRef : addButtonRef;
    if (focusAfterChange.current) target.current?.focus();
    focusAfterChange.current = null;
  }, [isInCart]);

  if (max === 0) return null;
  if (!isInCart && isCartFull) {
    return <p className="add-to-cart__full">Your cart is full ({MAX_CART_ITEMS} products).</p>;
  }

  function handleAdd() {
    focusAfterChange.current = "stepper";
    add(product);
    setStatus(statusText(product.name, Math.min(quantity + 1, max), max));
  }

  function handleChange(nextQuantity) {
    if (nextQuantity === 0) focusAfterChange.current = "add";
    setQuantity(product.id, nextQuantity);
    setStatus(statusText(product.name, Math.min(nextQuantity, max), max));
  }

  return (
    <div className="add-to-cart">
      {isInCart ? (
        <QuantityStepper
          value={Math.min(quantity, max)}
          max={max}
          itemName={product.name}
          size={size}
          onChange={handleChange}
          increaseRef={increaseRef}
        />
      ) : (
        <Button ref={addButtonRef} size={size} onClick={handleAdd}>
          Add to cart<span className="visually-hidden">: {product.name}</span>
        </Button>
      )}
      {isInCart && quantity >= max && (
        <span className="add-to-cart__limit" aria-hidden="true">
          Max {max}
        </span>
      )}
      <span className="visually-hidden" role="status">
        {status}
      </span>
    </div>
  );
}
