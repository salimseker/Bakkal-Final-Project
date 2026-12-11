// Right column of checkout: the products (name × quantity, line total), the
// coupon, the totals and the "Place order" button with the reason when it is
// disabled. Changes to the cart are made on the cart page ("Edit cart").

import { Link } from "react-router";
import { formatMoney } from "../../utils/money.js";
import { Button, Card } from "../ui/index.js";
import "./CartSummary.css";
import "./CheckoutSummary.css";

function Row({ label, value, className }) {
  return (
    <div className={className ? `cart-summary__row ${className}` : "cart-summary__row"}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function CheckoutSummary({
  items,
  totals,
  couponCode,
  blockedReason,
  isPlacing = false,
  onPlaceOrder,
}) {
  return (
    <Card as="section" padding="lg" className="cart-summary" aria-labelledby="checkout-summary-title">
      <div className="checkout-summary__header">
        <h2 id="checkout-summary-title" className="cart-summary__title">
          Your order
        </h2>
        <Link to="/cart">Edit cart</Link>
      </div>

      {/* Long carts scroll here; tabIndex lets keyboard users scroll it too. */}
      <ul className="checkout-summary__items" aria-label="Products in your order" tabIndex={0}>
        {items.map((item) => (
          <li key={item.productId} className="checkout-summary__item">
            <span>
              {item.name} <span className="checkout-summary__quantity">× {item.quantity}</span>
            </span>
            <span>{formatMoney(item.price * item.quantity)}</span>
          </li>
        ))}
      </ul>

      <dl className="cart-summary__rows">
        <Row label="Subtotal" value={formatMoney(totals.subtotal)} />
        {totals.discount > 0 && (
          <Row
            label={`Coupon ${couponCode}`}
            value={`−${formatMoney(totals.discount)}`}
            className="cart-summary__row--discount"
          />
        )}
        <Row label="Delivery" value={totals.deliveryFee === 0 ? "Free" : formatMoney(totals.deliveryFee)} />
        <Row label="Total" value={formatMoney(totals.total)} className="cart-summary__row--total" />
      </dl>

      {blockedReason && (
        <p id="checkout-blocked-reason" className="cart-summary__blocked">
          {blockedReason}
        </p>
      )}
      <Button
        size="lg"
        isFullWidth
        isLoading={isPlacing}
        disabled={Boolean(blockedReason)}
        aria-describedby={blockedReason ? "checkout-blocked-reason" : undefined}
        onClick={onPlaceOrder}
      >
        Place order
      </Button>
    </Card>
  );
}
