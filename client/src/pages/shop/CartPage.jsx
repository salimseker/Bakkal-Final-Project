// /cart: the cart lines, the order summary with the coupon box, and an
// "Empty cart" button. On open the cart is checked with the server
// (POST /api/cart/validate); every change it made is listed as a notice.
// Works for guests too; only coupons need a login. When checkout sends the
// customer back because of 409 OUT_OF_STOCK, the products concerned are listed.

import { useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import CartItemRow from "../../components/shop/CartItemRow.jsx";
import CartSummary from "../../components/shop/CartSummary.jsx";
import CouponInput from "../../components/shop/CouponInput.jsx";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorMessage,
  Spinner,
  buttonClassName,
} from "../../components/ui/index.js";
import { useAuth } from "../../hooks/useAuth.js";
import { useCartValidation } from "../../hooks/useCartValidation.js";
import { useCoupon } from "../../hooks/useCoupon.js";
import { selectSubtotal, useCartStore } from "../../store/cartStore.js";
import { cartTotals } from "../../utils/cartTotals.js";
import "./CartPage.css";

function CartNotices({ notices, onDismiss }) {
  if (notices.length === 0) return null;
  return (
    <section className="cart-page__notices" aria-labelledby="cart-notices-title">
      <h2 id="cart-notices-title" className="cart-page__notices-title">
        <span aria-hidden="true">⚠ </span>Your cart was updated
      </h2>
      <ul>
        {notices.map((notice) => (
          <li key={notice.id}>{notice.text}</li>
        ))}
      </ul>
      <Button variant="secondary" size="sm" onClick={onDismiss}>
        OK, got it
      </Button>
    </section>
  );
}

function stockProblemText({ name, requested, available }) {
  const left = available === 0 ? "none are left" : `only ${available} left`;
  return `${name}: you asked for ${requested}, ${left}.`;
}

// Shown after checkout answered 409 OUT_OF_STOCK (problems come in the router state).
function StockProblems({ problems, onDismiss }) {
  if (!problems?.length) return null;
  return (
    <section className="cart-page__notices" aria-labelledby="stock-problems-title">
      <h2 id="stock-problems-title" className="cart-page__notices-title">
        <span aria-hidden="true">⚠ </span>We could not place your order
      </h2>
      <p className="cart-page__notices-text">
        Some products do not have enough stock. Your cart was checked again: please review it and go to
        checkout once more.
      </p>
      <ul>
        {problems.map((problem) => (
          <li key={problem.productId}>{stockProblemText(problem)}</li>
        ))}
      </ul>
      <Button variant="secondary" size="sm" onClick={onDismiss}>
        OK, got it
      </Button>
    </section>
  );
}

// The check can empty the cart (every product gone), so its notices are shown here too.
function EmptyCart({ notices, onDismiss, stockNotice }) {
  return (
    <div className="container cart-page">
      <h1 className="cart-page__title">Your cart</h1>
      {stockNotice}
      <CartNotices notices={notices} onDismiss={onDismiss} />
      <EmptyState
        icon="🛒"
        title="Your cart is empty"
        description="Find something you like and add it to your cart."
        action={
          <Link to="/products" className={buttonClassName()}>
            Start shopping
          </Link>
        }
      />
    </div>
  );
}

/** What screen readers hear about the cart check (the notices follow as a list). */
function liveStatus({ isChecking, notices }) {
  if (isChecking) return "Checking prices and stock…";
  if (notices.length === 1) return "Your cart was updated: 1 change.";
  if (notices.length > 1) return `Your cart was updated: ${notices.length} changes.`;
  return "";
}

/** Why checkout is not possible right now (the minimum is checked by CartSummary). */
function blockedReason(validation, coupon) {
  if (validation.isChecking) return "Checking prices and stock…";
  if (validation.error) return "We could not check your cart. Please try again before checking out.";
  if (coupon.isChecking) return "Checking your coupon…";
  if (coupon.error) return "We could not check your coupon. Remove it or try again later.";
  return null;
}

export default function CartPage() {
  const { user } = useAuth();
  const items = useCartStore((state) => state.items);
  const subtotal = useCartStore(selectSubtotal);
  const clear = useCartStore((state) => state.clear);
  const remove = useCartStore((state) => state.remove);
  const validation = useCartValidation();
  const coupon = useCoupon({ subtotal, canUseCoupons: Boolean(user) });
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isStockNoticeOpen, setIsStockNoticeOpen] = useState(true);
  const location = useLocation();
  const titleRef = useRef(null);

  const stockNotice = (
    <StockProblems
      problems={isStockNoticeOpen ? location.state?.stockProblems : null}
      onDismiss={() => setIsStockNoticeOpen(false)}
    />
  );

  if (items.length === 0) {
    return (
      <EmptyCart notices={validation.notices} onDismiss={validation.dismissNotices} stockNotice={stockNotice} />
    );
  }

  const totals = cartTotals({ subtotal, coupon: coupon.coupon });
  const count = items.length;

  function handleRemove(item) {
    remove(item.productId);
    // The removed row had the focus; give it to the heading so it is not lost.
    titleRef.current?.focus();
  }

  return (
    <div className="container cart-page">
      <h1 className="cart-page__title" ref={titleRef} tabIndex={-1}>
        Your cart <span className="cart-page__count">({count === 1 ? "1 product" : `${count} products`})</span>
      </h1>

      <p className="visually-hidden" role="status">
        {liveStatus(validation)}
      </p>
      {stockNotice}
      <CartNotices notices={validation.notices} onDismiss={validation.dismissNotices} />

      {validation.isChecking && (
        <p className="cart-page__checking" aria-hidden="true">
          <Spinner size="sm" label={null} /> Checking prices and stock…
        </p>
      )}
      {validation.error && (
        <ErrorMessage
          title="Could not check your cart"
          message={validation.error.message}
          onRetry={validation.retry}
        />
      )}

      <div className="cart-page__layout">
        <section className="cart-page__lines" aria-label="Products in your cart">
          <ul className="cart-page__list">
            {items.map((item) => (
              <CartItemRow key={item.productId} item={item} onRemove={handleRemove} />
            ))}
          </ul>
          <div className="cart-page__actions">
            <Link to="/products">← Continue shopping</Link>
            <Button variant="ghost" size="sm" onClick={() => setIsConfirmOpen(true)}>
              Empty cart
            </Button>
          </div>
        </section>

        <CartSummary
          totals={totals}
          couponCode={coupon.code}
          blockedReason={blockedReason(validation, coupon)}
          coupon={
            <CouponInput
              isGuest={!user}
              appliedCode={coupon.code}
              isChecking={coupon.isChecking}
              error={coupon.error}
              notice={coupon.notice}
              onApply={coupon.apply}
              onRemove={coupon.remove}
            />
          }
        />
      </div>

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title="Empty your cart?"
        message="All products and the coupon will be removed from your cart."
        confirmLabel="Empty cart"
        cancelLabel="Keep my cart"
        onConfirm={() => {
          setIsConfirmOpen(false);
          clear();
        }}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </div>
  );
}
