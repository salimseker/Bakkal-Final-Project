// "−  2  +" control for the quantity of one cart line. At the minimum the
// minus button removes the line instead (onChange(0)). At the maximum the plus
// button stays focusable but does nothing, so keyboard focus is never lost.
//   <QuantityStepper value={2} max={5} itemName="Bread" onChange={setQuantity} />

import { MIN_ITEM_QUANTITY } from "../../utils/constants.js";
import "./QuantityStepper.css";

export default function QuantityStepper({
  value,
  max,
  itemName,
  onChange,
  size = "md",
  increaseRef,
  decreaseRef,
}) {
  const isAtMin = value <= MIN_ITEM_QUANTITY;
  const isAtMax = value >= max;

  function handleIncrease() {
    if (!isAtMax) onChange(value + 1);
  }

  function handleDecrease() {
    onChange(isAtMin ? 0 : value - 1);
  }

  return (
    <div
      className={`quantity-stepper quantity-stepper--${size}`}
      role="group"
      aria-label={`Quantity of ${itemName}`}
    >
      <button
        type="button"
        ref={decreaseRef}
        className="quantity-stepper__button"
        onClick={handleDecrease}
        aria-label={isAtMin ? `Remove ${itemName} from the cart` : "Decrease quantity"}
      >
        <span aria-hidden="true">{isAtMin ? "🗑" : "−"}</span>
      </button>
      <span className="quantity-stepper__value">{value}</span>
      <button
        type="button"
        ref={increaseRef}
        className="quantity-stepper__button"
        onClick={handleIncrease}
        aria-disabled={isAtMax || undefined}
        aria-label={isAtMax ? `Increase quantity (the most you can buy is ${max})` : "Increase quantity"}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}
