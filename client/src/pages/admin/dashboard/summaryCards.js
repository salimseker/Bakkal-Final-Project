// The four dashboard cards built from GET /api/admin/stats/summary. Waiting
// orders turn amber and low-stock products red when they need attention.

import { formatMoney } from "../../../utils/money.js";

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function buildSummaryCards(summary) {
  const { todayRevenue, todayOrders, waitingOrders, lowStockProducts } = summary;
  return [
    {
      key: "todayRevenue",
      label: "Today's revenue",
      value: formatMoney(todayRevenue),
      note: "Cancelled orders not counted",
      tone: "neutral",
      to: "/admin/orders",
    },
    {
      key: "todayOrders",
      label: "Orders today",
      value: String(todayOrders),
      note: todayOrders === 0 ? "No orders yet today" : `${plural(todayOrders, "order")} placed today`,
      tone: "neutral",
      to: "/admin/orders",
    },
    {
      key: "waitingOrders",
      label: "Waiting orders",
      value: String(waitingOrders),
      note: waitingOrders === 0 ? "Nothing to prepare" : "Needs attention: received or preparing",
      tone: waitingOrders === 0 ? "neutral" : "warning",
      to: waitingOrders === 0 ? "/admin/orders" : "/admin/orders?status=received",
    },
    {
      key: "lowStockProducts",
      label: "Low-stock products",
      value: String(lowStockProducts),
      note: lowStockProducts === 0 ? "Every product is in stock" : "Needs restocking",
      tone: lowStockProducts === 0 ? "neutral" : "danger",
      to: "/admin/low-stock",
    },
  ];
}
