// Admin order detail (/admin/orders/:id): customer, delivery address, payment,
// note, items with totals and the status history with who changed it and when.
// The header has the status buttons (next step, cancel).

import { Link, useParams } from "react-router";
import { getAdminOrder } from "../../api/admin/orders.js";
import { EmptyState, ErrorMessage, OrderStatusBadge, Spinner, buttonClassName } from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import { CustomerSection, DeliverySection, OrderHistory, OrderItems } from "./orders/OrderDetailSections.jsx";
import OrderStatusActions from "./orders/OrderStatusActions.jsx";
import { formatDateTime, orderNumber } from "./orders/orderFormat.js";
import { useOrderStatusChange } from "./orders/useOrderStatusChange.js";
import "./OrdersPage.css";

const ORDERS_PATH = "/admin/orders";

function BackLink() {
  return (
    <Link to={ORDERS_PATH} className="admin-order__back">
      ← All orders
    </Link>
  );
}

function NotFound() {
  return (
    <EmptyState
      title="Order not found"
      description="Check the order number, or find the order in the list."
      action={
        <Link to={ORDERS_PATH} className={buttonClassName({ variant: "secondary" })}>
          Back to orders
        </Link>
      }
    />
  );
}

function OrderDetail({ order, onChanged }) {
  const { pendingId, changeStatus } = useOrderStatusChange({ onChanged });

  return (
    <>
      <header className="admin-order__header">
        <h1>Order {orderNumber(order.id)}</h1>
        <OrderStatusBadge status={order.status} />
        <p className="admin-order__muted">
          Placed <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>
        </p>
        <OrderStatusActions
          order={order}
          isPending={pendingId === order.id}
          onChange={(status) => changeStatus(order, status)}
        />
      </header>
      <div className="admin-order__grid">
        <OrderItems order={order} />
        <div className="admin-order__side stack">
          <CustomerSection customer={order.customer} />
          <DeliverySection order={order} />
          <OrderHistory history={order.history} />
        </div>
      </div>
    </>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const { data: order, error, reload } = useApi((signal) => getAdminOrder(id, { signal }), [id]);

  function renderBody() {
    if (error?.status === 404 || error?.code === "VALIDATION_ERROR") return <NotFound />;
    if (error) return <ErrorMessage title="Could not load the order" message={error.message} onRetry={reload} />;
    // After a link to another order, the old one is not shown while the new one loads.
    if (!order || String(order.id) !== id) return <Spinner label="Loading the order" />;
    return <OrderDetail order={order} onChanged={reload} />;
  }

  return (
    <div className="admin-order stack">
      <BackLink />
      {renderBody()}
    </div>
  );
}
