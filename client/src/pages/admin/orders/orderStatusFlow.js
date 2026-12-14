// Which status an order can move to from the admin panel (same rules as the
// server: received → preparing → on_the_way → delivered; received or
// preparing → cancelled).

import { ORDER_STATUS_FLOW, getOrderStatus } from "../../../components/ui/index.js";

const CANCELLABLE = new Set(["received", "preparing"]);

/** The next step in the normal flow, or null for delivered / cancelled orders. */
export function nextStatusOf(status) {
  const index = ORDER_STATUS_FLOW.indexOf(status);
  if (index === -1 || index === ORDER_STATUS_FLOW.length - 1) return null;
  return ORDER_STATUS_FLOW[index + 1];
}

export function canCancelStatus(status) {
  return CANCELLABLE.has(status);
}

/** "Move to Preparing" */
export function moveLabel(status) {
  return `Move to ${getOrderStatus(status).label}`;
}
