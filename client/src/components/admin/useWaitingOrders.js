// Number of orders waiting for the store (received + preparing), from
// GET /api/admin/stats/summary. Reloads every 60 s and whenever an admin page
// changes an order status. null until the first answer.
// The badge is only a hint: when a refresh fails, the last known number stays
// and the next refresh tries again (the Orders page shows real errors).

import { useEffect, useState } from "react";
import { getStatsSummary } from "../../api/admin/stats.js";
import { onOrdersChanged } from "./ordersChanged.js";

export const WAITING_ORDERS_REFRESH_MS = 60_000;

export function useWaitingOrders() {
  const [waitingOrders, setWaitingOrders] = useState(null);

  useEffect(() => {
    let controller = null;

    async function refresh() {
      controller?.abort();
      controller = new AbortController();
      try {
        const { data } = await getStatsSummary({ signal: controller.signal });
        setWaitingOrders(data.waitingOrders);
      } catch {
        // Aborted or failed: keep the last known number, the next refresh tries again.
      }
    }

    refresh();
    const timer = setInterval(refresh, WAITING_ORDERS_REFRESH_MS);
    const stopListening = onOrdersChanged(refresh);
    return () => {
      clearInterval(timer);
      stopListening();
      controller?.abort();
    };
  }, []);

  return waitingOrders;
}
