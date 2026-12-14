// Column config of the admin order table (see DataTable).

import { Link } from "react-router";
import { OrderStatusBadge } from "../../../components/ui/index.js";
import { formatMoney } from "../../../utils/money.js";
import { formatDateTime, orderNumber } from "./orderFormat.js";

function itemCountText(count) {
  return count === 1 ? "1 item" : `${count} items`;
}

export function buildOrderColumns() {
  return [
    {
      key: "id",
      header: "Order",
      render: (order) => (
        <Link to={`/admin/orders/${order.id}`} className="admin-order-number" aria-label={`Order ${order.id} details`}>
          {orderNumber(order.id)}
        </Link>
      ),
    },
    { key: "customer", header: "Customer", render: (order) => order.customer?.name ?? "–" },
    { key: "itemCount", header: "Items", align: "end", render: (order) => itemCountText(order.itemCount) },
    { key: "total", header: "Total", align: "end", render: (order) => formatMoney(order.total) },
    { key: "status", header: "Status", render: (order) => <OrderStatusBadge status={order.status} /> },
    {
      key: "createdAt",
      header: "Placed",
      render: (order) => <time dateTime={order.createdAt}>{formatDateTime(order.createdAt)}</time>,
    },
  ];
}
