// Order status as a colored badge with its text label.
//   <OrderStatusBadge status={order.status} />
// status: "received" | "preparing" | "on_the_way" | "delivered" | "cancelled"

import Badge from "./Badge.jsx";
import { getOrderStatus } from "./orderStatus.js";

export default function OrderStatusBadge({ status, className }) {
  const { label, tone } = getOrderStatus(status);

  return (
    <Badge tone={tone} hasDot className={className}>
      {label}
    </Badge>
  );
}
