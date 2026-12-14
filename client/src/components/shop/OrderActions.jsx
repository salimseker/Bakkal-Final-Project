// Buttons under an order: "Cancel order" (only while the server says
// canCancel, asks first) and "Order again" (puts the products back into the
// cart at today's prices and opens the cart).
//   <OrderActions order={order} onCancelled={reload} />

import { useState } from "react";
import { cancelOrder } from "../../api/orders.js";
import { useOrderAgain } from "../../hooks/useOrderAgain.js";
import { useToast } from "../../hooks/useToast.js";
import { Button, ConfirmDialog, ErrorMessage } from "../ui/index.js";
import "./OrderActions.css";

const INVALID_STATUS_CHANGE = "INVALID_STATUS_CHANGE";

export default function OrderActions({ order, onCancelled }) {
  const toast = useToast();
  const { orderAgain, isBusy, error: orderAgainError } = useOrderAgain();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  async function handleCancel() {
    setIsCancelling(true);
    try {
      await cancelOrder(order.id);
      toast.success(`Order #${order.id} was cancelled.`);
    } catch (failure) {
      // The store may have started preparing it in the meantime.
      toast.error(
        failure.code === INVALID_STATUS_CHANGE
          ? "This order can no longer be cancelled: the store has already started preparing it."
          : failure.message,
      );
    } finally {
      setIsCancelling(false);
      setIsConfirmOpen(false);
      onCancelled();
    }
  }

  return (
    <div className="order-actions">
      {orderAgainError && (
        <ErrorMessage
          title="Could not add this order to your cart"
          message={orderAgainError.message}
          onRetry={() => orderAgain(order)}
        />
      )}
      <div className="order-actions__buttons">
        <Button onClick={() => orderAgain(order)} isLoading={isBusy}>
          Order again
        </Button>
        {order.canCancel && (
          <Button variant="danger" onClick={() => setIsConfirmOpen(true)}>
            Cancel order
          </Button>
        )}
      </div>
      {order.canCancel && (
        <p className="order-actions__hint">You can cancel until the store starts preparing your order.</p>
      )}

      <ConfirmDialog
        isOpen={isConfirmOpen}
        title={`Cancel order #${order.id}?`}
        message="The order will be cancelled and the products go back to the store. This cannot be undone."
        confirmLabel="Cancel order"
        cancelLabel="Keep my order"
        isConfirming={isCancelling}
        onConfirm={handleCancel}
        onCancel={() => setIsConfirmOpen(false)}
      />
    </div>
  );
}
