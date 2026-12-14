// A small signal between admin pages: after an order status changes, the page
// calls notifyOrdersChanged() and the sidebar's waiting-orders badge reloads
// at once instead of waiting for its next 60-second refresh.

const ORDERS_CHANGED_EVENT = "bakkal:admin-orders-changed";

export function notifyOrdersChanged() {
  window.dispatchEvent(new Event(ORDERS_CHANGED_EVENT));
}

/** Calls `listener` on every change; returns the function that stops listening. */
export function onOrdersChanged(listener) {
  window.addEventListener(ORDERS_CHANGED_EVENT, listener);
  return () => window.removeEventListener(ORDERS_CHANGED_EVENT, listener);
}
