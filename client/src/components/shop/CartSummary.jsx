// Order summary on the cart page: subtotal, coupon discount, delivery fee with
// the free-delivery rule, total, the minimum-order check and the checkout
// button. Checkout stays disabled below the minimum, while the cart is being
// checked, or when the check failed; the reason is always written out.
//   <CartSummary totals={cartTotals(...)} couponCode="WELCOME10" coupon={<CouponInput/>} />

import { useId } from "react";
import { Link } from "react-router";
import { FREE_DELIVERY_THRESHOLD, MIN_ORDER_AMOUNT } from "../../utils/constants.js";
import { formatMoney } from "../../utils/money.js";
import { Button, Card, buttonClassName } from "../ui/index.js";
import "./CartSummary.css";

function deliveryRuleText({ deliveryFee, missingForFreeDelivery }) {
  if (deliveryFee === 0) return "Your order ships free.";
  return `Add ${formatMoney(missingForFreeDelivery)} more for free delivery (from ${formatMoney(FREE_DELIVERY_THRESHOLD)}).`;
}

function SummaryRow({ label, value, className }) {
  return (
    <div className={className ? `cart-summary__row ${className}` : "cart-summary__row"}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export default function CartSummary({ totals, couponCode, coupon, blockedReason }) {
  const reasonId = useId();
  const minimumText = totals.meetsMinimum
    ? null
    : `The minimum order is ${formatMoney(MIN_ORDER_AMOUNT)}. Add ${formatMoney(totals.missingForMinimum)} more to check out.`;
  const reason = minimumText ?? blockedReason;

  return (
    <Card as="section" padding="lg" className="cart-summary" aria-labelledby="cart-summary-title">
      <h2 id="cart-summary-title" className="cart-summary__title">
        Order summary
      </h2>

      {coupon}

      <dl className="cart-summary__rows">
        <SummaryRow label="Subtotal" value={formatMoney(totals.subtotal)} />
        {totals.discount > 0 && (
          <SummaryRow
            label={`Coupon ${couponCode}`}
            value={`−${formatMoney(totals.discount)}`}
            className="cart-summary__row--discount"
          />
        )}
        <SummaryRow
          label="Delivery"
          value={totals.deliveryFee === 0 ? "Free" : formatMoney(totals.deliveryFee)}
        />
        <SummaryRow label="Total" value={formatMoney(totals.total)} className="cart-summary__row--total" />
      </dl>

      <p className="cart-summary__rule">{deliveryRuleText(totals)}</p>

      {reason ? (
        <>
          <p id={reasonId} className="cart-summary__blocked">
            {reason}
          </p>
          <Button isFullWidth size="lg" disabled aria-describedby={reasonId}>
            Go to checkout
          </Button>
        </>
      ) : (
        <Link to="/checkout" className={buttonClassName({ size: "lg", isFullWidth: true })}>
          Go to checkout
        </Link>
      )}
    </Card>
  );
}
