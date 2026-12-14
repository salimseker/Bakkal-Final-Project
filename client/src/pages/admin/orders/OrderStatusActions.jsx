// Buttons on the order detail page: "Move to <next status>" and "Cancel order"
// (after a confirmation, because cancelling puts the items back in stock and
// cannot be undone). Nothing is shown for delivered or cancelled orders.
//   <OrderStatusActions order={order} isPending={pendingId === order.id} onChange={(status) => …} />

import { useState } from "react";
import { Button, ConfirmDialog } from "../../../components/ui/index.js";
import { orderNumber } from "./orderFormat.js";
import { moveLabel, nextStatusOf } from "./orderStatusFlow.js";

export default function OrderStatusActions({ order, isPending, onChange }) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const nextStatus = nextStatusOf(order.status);
  if (!nextStatus && !order.canCancel) return null;

  async function handleCancel() {
    await onChange("cancelled");
    setIsConfirmOpen(false);
  }

  return (
    <div className="admin-order__actions">
      {nextStatus && (
        <Button onClick={() => onChange(nextStatus)} isLoading={isPending && !isConfirmOpen}>
          {moveLabel(nextStatus)}
        </Button>
      )}
      {order.canCancel && (
        <Button variant="secondary" onClick={() => setIsConfirmOpen(true)} disabled={isPending}>
          Cancel order
        </Button>
      )}
      <ConfirmDialog
        isOpen={isConfirmOpen}
        title={`Cancel order ${orderNumber(order.id)}?`}
        message="Its items go back to stock and the customer sees the order as cancelled. This cannot be undone."
        confirmLabel="Cancel order"
        cancelLabel="Keep order"
        isConfirming={isPending}
        onConfirm={handleCancel}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </div>
  );
}
