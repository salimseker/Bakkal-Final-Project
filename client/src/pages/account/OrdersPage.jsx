// /orders (customers only): "Active" and "Past" tabs, newest first, with date,
// item count, total and status; 10 orders a page. Tab and page live in the
// URL (?status=past&page=2), so Back and reload keep them.

import { Link, useSearchParams } from "react-router";
import { listOrders } from "../../api/orders.js";
import {
  Card,
  EmptyState,
  ErrorMessage,
  OrderStatusBadge,
  Pagination,
  Skeleton,
  buttonClassName,
} from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import { formatDateTime } from "../../utils/dates.js";
import { formatMoney } from "../../utils/money.js";
import "./AccountPages.css";
import "./OrdersPage.css";

const ORDERS_PER_PAGE = 10;
const TABS = Object.freeze([
  { status: "active", label: "Active" },
  { status: "past", label: "Past" },
]);

const EMPTY_TEXT = Object.freeze({
  active: { title: "No active orders", description: "Orders on their way to you will show up here." },
  past: { title: "No past orders yet", description: "Delivered and cancelled orders will show up here." },
});

function readParams(searchParams) {
  const status = searchParams.get("status") === "past" ? "past" : "active";
  const page = Number.parseInt(searchParams.get("page") ?? "1", 10);
  return { status, page: Number.isInteger(page) && page > 0 ? page : 1 };
}

function OrderTabs({ current }) {
  return (
    <nav className="orders-page__tabs" aria-label="Order groups">
      {TABS.map((tab) => (
        <Link
          key={tab.status}
          to={tab.status === "active" ? "/orders" : `/orders?status=${tab.status}`}
          className={tab.status === current ? "orders-page__tab orders-page__tab--current" : "orders-page__tab"}
          aria-current={tab.status === current ? "page" : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

function OrderRow({ order }) {
  const itemText = order.itemCount === 1 ? "1 item" : `${order.itemCount} items`;
  return (
    <li>
      <Card as="article" className="order-row" aria-labelledby={`order-${order.id}-title`}>
        <div className="order-row__main">
          <h2 id={`order-${order.id}-title`} className="order-row__title">
            <Link to={`/orders/${order.id}`}>Order #{order.id}</Link>
          </h2>
          <p className="order-row__meta">
            <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time> · {itemText}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
        <p className="order-row__total">{formatMoney(order.total)}</p>
      </Card>
    </li>
  );
}

function OrdersSkeleton() {
  return (
    <ul className="orders-page__list" aria-hidden="true">
      {[1, 2, 3].map((key) => (
        <li key={key}>
          <Card className="order-row">
            <Skeleton width="40%" />
            <Skeleton width="20%" />
          </Card>
        </li>
      ))}
    </ul>
  );
}

function OrdersContent({ status, state, onPageChange }) {
  const { data: orders, meta, error, isLoading, reload } = state;
  if (error) return <ErrorMessage title="Could not load your orders" message={error.message} onRetry={reload} />;
  if (isLoading && !orders) return <OrdersSkeleton />;
  if (orders.length === 0) {
    return (
      <EmptyState
        icon="📦"
        title={EMPTY_TEXT[status].title}
        description={EMPTY_TEXT[status].description}
        action={
          <Link to="/products" className={buttonClassName()}>
            Start shopping
          </Link>
        }
      />
    );
  }
  return (
    <>
      <ul className="orders-page__list">
        {orders.map((order) => (
          <OrderRow key={order.id} order={order} />
        ))}
      </ul>
      <Pagination page={meta.page} totalPages={meta.totalPages} onChange={onPageChange} label="Order pages" />
    </>
  );
}

export default function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { status, page } = readParams(searchParams);
  const state = useApi(
    (signal) => listOrders({ status, page, limit: ORDERS_PER_PAGE }, { signal }),
    [status, page],
  );

  function handlePageChange(nextPage) {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(nextPage));
    setSearchParams(next);
  }

  return (
    <div className="container account-page">
      <header className="account-page__header">
        <h1 className="account-page__title">My orders</h1>
        {state.meta && !state.error && (
          <p className="account-page__intro" role="status">
            {state.meta.total === 1 ? "1 order" : `${state.meta.total} orders`}
          </p>
        )}
      </header>
      <OrderTabs current={status} />
      <section aria-label={status === "active" ? "Active orders" : "Past orders"} aria-busy={state.isLoading}>
        <OrdersContent status={status} state={state} onPageChange={handlePageChange} />
      </section>
    </div>
  );
}
