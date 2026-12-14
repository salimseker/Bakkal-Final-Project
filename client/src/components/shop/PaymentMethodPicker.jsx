// Step 2 of checkout: cash or card, both paid at the door. No card details are
// ever asked for online (the project never takes payments on the web).

import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "../../utils/constants.js";
import "./CheckoutAddressPicker.css";

const PAYMENT_HINTS = Object.freeze({
  cash: "Pay the courier in cash when your order arrives.",
  card: "The courier brings a card reader to your door.",
});

export default function PaymentMethodPicker({ value, onChange }) {
  return (
    <fieldset className="checkout-step">
      <legend className="checkout-step__title">2. Payment</legend>
      <div className="checkout-address__options">
        {PAYMENT_METHODS.map((method) => (
          <label
            key={method}
            className={value === method ? "address-option address-option--selected" : "address-option"}
          >
            <input
              type="radio"
              name="paymentMethod"
              value={method}
              checked={value === method}
              onChange={() => onChange(method)}
            />
            <span className="address-option__text">
              <span className="address-option__title">{PAYMENT_METHOD_LABELS[method]}</span>
              <span className="checkout-step__hint">{PAYMENT_HINTS[method]}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="checkout-step__note">
        <span aria-hidden="true">🔒 </span>
        You pay at the door. We never ask for your card details online.
      </p>
    </fieldset>
  );
}
