// /checkout (customers only): delivery address, payment method and a note on
// the left, the order summary with "Place order" on the right.
// The cart and the applied coupon come from the cart store; the coupon is
// checked again here, like on the cart page. "Place order" sends the order
// through hooks/usePlaceOrder.js, which handles every answer of the server.

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import CheckoutAddressPicker from "../../components/shop/CheckoutAddressPicker.jsx";
import CheckoutSummary from "../../components/shop/CheckoutSummary.jsx";
import PaymentMethodPicker from "../../components/shop/PaymentMethodPicker.jsx";
import { EmptyState, ErrorMessage, Field, Spinner, buttonClassName } from "../../components/ui/index.js";
import { useAddresses } from "../../hooks/useAddresses.js";
import { useCoupon } from "../../hooks/useCoupon.js";
import { usePlaceOrder } from "../../hooks/usePlaceOrder.js";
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

// After a successful order the cart is empty while the order page loads.
function PlacingOrder() {
  return (
    <div className="container checkout-page">
      <Spinner size="lg" label="Placing your order…" />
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
  const items = useCartStore((state) => state.items);
  const subtotal = useCartStore(selectSubtotal);
  const coupon = useCoupon({ subtotal, canUseCoupons: true });
  const addressBook = useAddresses();
  const [selectedId, setSelectedId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0]);
  const [note, setNote] = useState("");
  const [addressError, setAddressError] = useState(null);
  const order = usePlaceOrder({ onAddressMissing: addressBook.reload });
  const orderErrorRef = useRef(null);

  // The button is far from the top of the page: bring a new error into view.
  useEffect(() => {
    if (order.error) orderErrorRef.current?.scrollIntoView?.({ block: "center" });
  }, [order.error]);

  if (items.length === 0) return order.isPlacing ? <PlacingOrder /> : <EmptyCheckout />;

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
    order.place({
      items,
      addressId,
      paymentMethod,
      couponCode: coupon.coupon ? coupon.code : undefined,
      note: note.trim(),
    });
  }

  return (
    <div className="container checkout-page">
      <h1 className="checkout-page__title">Checkout</h1>
      {order.error && (
        <div ref={orderErrorRef}>
          <ErrorMessage title={order.error.title} message={order.error.message} />
        </div>
      )}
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
          isPlacing={order.isPlacing}
          onPlaceOrder={handlePlaceOrder}
        />
      </div>
    </div>
  );
}
