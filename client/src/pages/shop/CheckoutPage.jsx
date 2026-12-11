// /checkout (customers only): delivery address, payment method and a note on
// the left, the order summary with "Place order" on the right.
// The cart and the applied coupon come from the cart store; the coupon is
// checked again here, like on the cart page.
// TODO(day 10): send the order with api/orders.js and handle its answers.

import { useState } from "react";
import { Link } from "react-router";
import CheckoutAddressPicker from "../../components/shop/CheckoutAddressPicker.jsx";
import CheckoutSummary from "../../components/shop/CheckoutSummary.jsx";
import PaymentMethodPicker from "../../components/shop/PaymentMethodPicker.jsx";
import { EmptyState, Field, buttonClassName } from "../../components/ui/index.js";
import { useAddresses } from "../../hooks/useAddresses.js";
import { useCoupon } from "../../hooks/useCoupon.js";
import { useToast } from "../../hooks/useToast.js";
import { selectSubtotal, useCartStore } from "../../store/cartStore.js";
import { cartTotals } from "../../utils/cartTotals.js";
import { MAX_ORDER_NOTE_LENGTH, MIN_ORDER_AMOUNT, PAYMENT_METHODS } from "../../utils/constants.js";
import { formatMoney } from "../../utils/money.js";
import "./CheckoutPage.css";

const NO_ADDRESS_MESSAGE = "Choose a delivery address or add a new one.";

function EmptyCheckout() {
  return (
    <div className="container checkout-page">
      <h1 className="checkout-page__title">Checkout</h1>
      <EmptyState
        icon="🛒"
        title="Your cart is empty"
        description="Add some products before checking out."
        action={
          <Link to="/products" className={buttonClassName()}>
            Start shopping
          </Link>
        }
      />
    </div>
  );
}

/** The saved choice if it still exists, otherwise the default (listed first). */
function chosenAddressId(addresses, selectedId) {
  if (addresses.some((address) => address.id === selectedId)) return selectedId;
  return addresses[0]?.id ?? null;
}

function blockedReason({ totals, coupon }) {
  if (!totals.meetsMinimum) {
    return `The minimum order is ${formatMoney(MIN_ORDER_AMOUNT)}. Add ${formatMoney(totals.missingForMinimum)} more on the cart page.`;
  }
  if (coupon.isChecking) return "Checking your coupon…";
  if (coupon.error) return "We could not check your coupon. Remove it on the cart page or try again later.";
  return null;
}

export default function CheckoutPage() {
  const toast = useToast();
  const items = useCartStore((state) => state.items);
  const subtotal = useCartStore(selectSubtotal);
  const coupon = useCoupon({ subtotal, canUseCoupons: true });
  const addressBook = useAddresses();
  const [selectedId, setSelectedId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [note, setNote] = useState("");
  const [addressError, setAddressError] = useState(null);

  if (items.length === 0) return <EmptyCheckout />;

  const addressId = chosenAddressId(addressBook.addresses, selectedId);
  const totals = cartTotals({ subtotal, coupon: coupon.coupon });

  function handleSelect(id) {
    setSelectedId(id);
    setAddressError(null);
  }

  async function handleCreateAddress(fields) {
    const created = await addressBook.create(fields);
    handleSelect(created.id);
  }

  function handlePlaceOrder() {
    if (!addressId) {
      setAddressError(NO_ADDRESS_MESSAGE);
      return;
    }
    toast.info("Placing the order is coming soon.");
  }

  return (
    <div className="container checkout-page">
      <h1 className="checkout-page__title">Checkout</h1>
      <div className="checkout-page__layout">
        <div className="checkout-page__steps">
          <CheckoutAddressPicker
            addresses={addressBook.addresses}
            hasLoaded={addressBook.hasLoaded}
            error={addressBook.error}
            selectedId={addressId}
            validationError={addressError}
            onRetry={addressBook.reload}
            onSelect={handleSelect}
            onCreate={handleCreateAddress}
          />
          <PaymentMethodPicker value={paymentMethod} onChange={setPaymentMethod} />
          <fieldset className="checkout-step">
            <legend className="checkout-step__title">3. Note for the courier</legend>
            <Field
              as="textarea"
              label="Note (optional)"
              name="note"
              rows={3}
              maxLength={MAX_ORDER_NOTE_LENGTH}
              placeholder="For example: ring the bell twice"
              hint={`${note.length} / ${MAX_ORDER_NOTE_LENGTH} characters`}
              value={note}
              onChange={(event) => setNote(event.target.value.slice(0, MAX_ORDER_NOTE_LENGTH))}
            />
          </fieldset>
        </div>

        <CheckoutSummary
          items={items}
          totals={totals}
          couponCode={coupon.code}
          blockedReason={blockedReason({ totals, coupon })}
          onPlaceOrder={handlePlaceOrder}
        />
      </div>
    </div>
  );
}
