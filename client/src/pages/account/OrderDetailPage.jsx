// /orders/:id (customers only): order tracking. Timeline with times, the
// products, delivery address, payment, note and totals. While the order is
// not delivered or cancelled the page asks the server again every 30 seconds
// (the interval stops on unmount and once the order is final). Below the
// details: "Order again" and, while still possible, "Cancel order".

import { useEffect } from "react";
import { Link, useParams } from "react-router";
import { getOrder } from "../../api/orders.js";
import OrderActions from "../../components/shop/OrderActions.jsx";
import OrderTimeline from "../../components/shop/OrderTimeline.jsx";
import {
  Card,
  EmptyState,
  ErrorMessage,
  OrderStatusBadge,
  Skeleton,
  buttonClassName,
} from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import { ORDER_REFRESH_INTERVAL_MS, PAYMENT_METHOD_LABELS } from "../../utils/constants.js";
import { formatDateTime } from "../../utils/dates.js";
import { formatMoney } from "../../utils/money.js";
import "../../components/shop/CartSummary.css";
import "./AccountPages.css";
import "./OrderDetailPage.css";

const FINAL_STATUSES = new Set(["delivered", "cancelled"]);
const NOT_FOUND_STATUS = 404;
const ID_PATTERN = /^[1-9]\d*$/;

function OrderNotFound() {
  return (
    <div className="container account-page">
      <h1 className="account-page__title">Order not found</h1>
      <EmptyState
        icon="📦"
        title="We could not find this order"
        description="It may belong to another account, or the link is wrong."
        action={
          <Link to="/orders" className={buttonClassName()}>
            See my orders
          </Link>
        }
      />
    </div>
  );
}

/** Asks for the order again every 30 s until it is delivered or cancelled. */
function useOrderRefresh(status, reload) {
  const isFinal = !status || FINAL_STATUSES.has(status);
  useEffect(() => {
    if (isFinal) return undefined;
    const timer = setInterval(reload, ORDER_REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isFinal, reload]);
  return !isFinal;
}

function OrderItems({ items }) {
  return (
    <table className="order-items">
      <caption className="visually-hidden">Products in this order</caption>
      <thead>
        <tr>
          <th scope="col">Product</th>
          <th scope="col">Price</th>
          <th scope="col">Qty</th>
          <th scope="col">Total</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.productId}>
            <th scope="row">
              <Link to={`/products/${item.productId}`}>{item.productName}</Link>
            </th>
            <td>{formatMoney(item.unitPrice)}</td>
            <td>{item.quantity}</td>
            <td>{formatMoney(item.lineTotal)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function OrderTotals({ order }) {
  return (
    <dl className="cart-summary__rows">
      <div className="cart-summary__row">
        <dt>Subtotal</dt>
        <dd>{formatMoney(order.subtotal)}</dd>
      </div>
      {order.discount > 0 && (
        <div className="cart-summary__row cart-summary__row--discount">
          <dt>Coupon {order.couponCode}</dt>
          <dd>−{formatMoney(order.discount)}</dd>
        </div>
      )}
      <div className="cart-summary__row">
        <dt>Delivery</dt>
        <dd>{order.deliveryFee === 0 ? "Free" : formatMoney(order.deliveryFee)}</dd>
      </div>
      <div className="cart-summary__row cart-summary__row--total">
        <dt>Total</dt>
        <dd>{formatMoney(order.total)}</dd>
      </div>
    </dl>
  );
}

function OrderSkeleton() {
  return (
    <div className="container account-page order-detail" aria-busy="true">
      <p className="visually-hidden" role="status">
        Loading your order…
      </p>
      <Skeleton width="40%" height={36} />
      <div className="order-detail__layout">
        <Card padding="lg" className="account-page__card">
          <Skeleton count={6} />
        </Card>
        <Card padding="lg" className="account-page__card">
          <Skeleton count={4} />
        </Card>
      </div>
    </div>
  );
}

function OrderDetails({ order, isRefreshing, refreshError, onRetry }) {
  return (
    <div className="container account-page order-detail">
      <header className="order-detail__header">
        <div>
          <h1 className="account-page__title">Order #{order.id}</h1>
          <p className="account-page__intro">
            Placed on <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </header>

      {isRefreshing && (
        <p className="account-page__readonly">This page updates itself every 30 seconds.</p>
      )}
      {refreshError && (
        <ErrorMessage title="Could not refresh this order" message={refreshError.message} onRetry={onRetry} />
      )}

      <div className="order-detail__layout">
        <div className="order-detail__main">
          <Card as="section" padding="lg" className="account-page__card" aria-labelledby="order-progress-title">
            <h2 id="order-progress-title" className="account-page__card-title">
              Progress
            </h2>
            <OrderTimeline status={order.status} history={order.history} />
          </Card>
          <Card as="section" padding="lg" className="account-page__card" aria-labelledby="order-items-title">
            <h2 id="order-items-title" className="account-page__card-title">
              Products
            </h2>
            <OrderItems items={order.items} />
          </Card>
        </div>

        <Card as="section" padding="lg" className="account-page__card" aria-labelledby="order-info-title">
          <h2 id="order-info-title" className="account-page__card-title">
            Delivery and payment
          </h2>
          <dl className="order-detail__facts">
            <dt>Address</dt>
            <dd>
              <strong>{order.address.title}</strong>
              <br />
              {order.address.fullAddress}
              <br />
              {order.address.district} / {order.address.city}
            </dd>
            <dt>Payment</dt>
            <dd>{PAYMENT_METHOD_LABELS[order.paymentMethod] ?? order.paymentMethod}</dd>
            {order.note && (
              <>
                <dt>Note</dt>
                <dd className="order-detail__note">{order.note}</dd>
              </>
            )}
          </dl>
          <OrderTotals order={order} />
        </Card>
      </div>
      <OrderActions order={order} onCancelled={onRetry} />
      <Link to="/orders">← All my orders</Link>
    </div>
  );
}

function LoadedOrder({ id }) {
  const { data: order, error, reload } = useApi((signal) => getOrder(id, { signal }), [id]);
  const isRefreshing = useOrderRefresh(order?.status, reload);

  if (!order) {
    if (error?.status === NOT_FOUND_STATUS) return <OrderNotFound />;
    if (error) {
      return (
        <div className="container account-page">
          <ErrorMessage title="Could not load this order" message={error.message} onRetry={reload} />
        </div>
      );
    }
    return <OrderSkeleton />;
  }

  return (
    <OrderDetails
      order={order}
      isRefreshing={isRefreshing}
      refreshError={error}
      onRetry={reload}
    />
  );
}

export default function OrderDetailPage() {
  const { id } = useParams();
  if (!ID_PATTERN.test(id ?? "")) return <OrderNotFound />;
  return <LoadedOrder key={id} id={id} />;
}

