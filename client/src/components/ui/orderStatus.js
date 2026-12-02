// Display label and badge tone for each order status (see the API contract).
//   getOrderStatus("on_the_way") → { label: "On the way", tone: "info" }
// ORDER_STATUS_FLOW is the normal order of steps, useful for a timeline.

export const ORDER_STATUS = Object.freeze({
  received: Object.freeze({ label: "Received", tone: "warning" }),
  preparing: Object.freeze({ label: "Preparing", tone: "info" }),
  on_the_way: Object.freeze({ label: "On the way", tone: "info" }),
  delivered: Object.freeze({ label: "Delivered", tone: "success" }),
  cancelled: Object.freeze({ label: "Cancelled", tone: "danger" }),
});

export const ORDER_STATUS_FLOW = Object.freeze(["received", "preparing", "on_the_way", "delivered"]);

const UNKNOWN_STATUS_TONE = "neutral";

export function getOrderStatus(status) {
  if (Object.hasOwn(ORDER_STATUS, status)) return ORDER_STATUS[status];
  return { label: status ? String(status) : "Unknown", tone: UNKNOWN_STATUS_TONE };
}
