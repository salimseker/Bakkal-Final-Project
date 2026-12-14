// Parts of the admin order detail page (OrderDetailPage.jsx).

import { Card, OrderStatusBadge } from "../../../components/ui/index.js";
import DataTable from "../../../components/admin/DataTable.jsx";
import { formatMoney } from "../../../utils/money.js";
import { PAYMENT_LABELS, formatDateTime } from "./orderFormat.js";

const ITEM_COLUMNS = Object.freeze([
  { key: "productName", header: "Product" },
  { key: "unitPrice", header: "Unit price", align: "end", render: (item) => formatMoney(item.unitPrice) },
  { key: "quantity", header: "Qty", align: "end" },
  { key: "lineTotal", header: "Line total", align: "end", render: (item) => formatMoney(item.lineTotal) },
]);

function Section({ title, children, className }) {
  const titleId = `order-${title.toLowerCase().replaceAll(" ", "-")}`;
  return (
    <Card as="section" aria-labelledby={titleId} className={className}>
      <h2 id={titleId} className="admin-order__section-title">
        {title}
      </h2>
      {children}
    </Card>
  );
}

function TotalRow({ label, value, isTotal = false }) {
  return (
    <div className={isTotal ? "admin-order-totals__row admin-order-totals__row--total" : "admin-order-totals__row"}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function OrderItems({ order }) {
  return (
    <Section title="Items" className="admin-order__items">
      <DataTable
        caption="Ordered items"
        columns={ITEM_COLUMNS}
        rows={order.items}
        getRowKey={(item) => item.productId}
      />
      <dl className="admin-order-totals">
        <TotalRow label="Subtotal" value={formatMoney(order.subtotal)} />
        {order.discount > 0 && (
          <TotalRow
            label={order.couponCode ? `Discount (${order.couponCode})` : "Discount"}
            value={`−${formatMoney(order.discount)}`}
          />
        )}
        <TotalRow label="Delivery" value={order.deliveryFee === 0 ? "Free" : formatMoney(order.deliveryFee)} />
        <TotalRow label="Total" value={formatMoney(order.total)} isTotal />
      </dl>
    </Section>
  );
}

export function CustomerSection({ customer }) {
  return (
    <Section title="Customer">
      <p className="admin-order__strong">{customer.name}</p>
      <p>
        <a href={`mailto:${customer.email}`}>{customer.email}</a>
      </p>
      {customer.phone && (
        <p>
          <a href={`tel:${customer.phone}`}>{customer.phone}</a>
        </p>
      )}
    </Section>
  );
}

export function DeliverySection({ order }) {
  const { address } = order;
  return (
    <Section title="Delivery">
      <p className="admin-order__strong">{address.title}</p>
      <p>{address.fullAddress}</p>
      <p>
        {address.district} / {address.city}
      </p>
      <p className="admin-order__label">Payment</p>
      <p>{PAYMENT_LABELS[order.paymentMethod] ?? order.paymentMethod}</p>
      <p className="admin-order__label">Customer note</p>
      <p className={order.note ? "admin-order__note" : "admin-order__muted"}>{order.note || "No note"}</p>
    </Section>
  );
}

export function OrderHistory({ history }) {
  return (
    <Section title="History">
      <ol className="admin-order-history">
        {history.map((entry) => (
          <li key={`${entry.status}-${entry.changedAt}`} className="admin-order-history__entry">
            <OrderStatusBadge status={entry.status} />
            <span>
              <time dateTime={entry.changedAt}>{formatDateTime(entry.changedAt)}</time>
              {entry.changedBy && <span className="admin-order__muted"> by {entry.changedBy.name}</span>}
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}
