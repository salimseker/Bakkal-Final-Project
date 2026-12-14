// Changes an order's status from the list or the detail page: one request at
// a time per order, a toast with the result, and a refresh afterwards (also
// when the server refuses because someone else changed the order first).
//   const { pendingId, changeStatus } = useOrderStatusChange({ onChanged: reload });
//   changeStatus(order, "preparing")

import { useState } from "react";
import { changeOrderStatus } from "../../../api/admin/orders.js";
import { notifyOrdersChanged } from "../../../components/admin/ordersChanged.js";
import { getOrderStatus } from "../../../components/ui/index.js";
import { useToast } from "../../../hooks/useToast.js";
import { orderNumber } from "./orderFormat.js";

const INVALID_CHANGE = "INVALID_STATUS_CHANGE";

function successMessage(order, status) {
  if (status === "cancelled") return `Order ${orderNumber(order.id)} was cancelled. Its items are back in stock.`;
  return `Order ${orderNumber(order.id)} is now ${getOrderStatus(status).label.toLowerCase()}.`;
}

export function useOrderStatusChange({ onChanged }) {
  const toast = useToast();
  const [pendingId, setPendingId] = useState(null);

  async function changeStatus(order, status) {
    if (pendingId !== null) return false;
    setPendingId(order.id);
    try {
      await changeOrderStatus(order.id, status);
      toast.success(successMessage(order, status));
      return true;
    } catch (error) {
      toast.error(
        error.code === INVALID_CHANGE
          ? `Order ${orderNumber(order.id)} was already changed by someone else. The latest status is shown now.`
          : error.message,
      );
      return false;
    } finally {
      setPendingId(null);
      notifyOrdersChanged();
      onChanged();
    }
  }

  return { pendingId, changeStatus };
}
