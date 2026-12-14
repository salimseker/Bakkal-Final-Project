// "Move to <next status>" button of one row in the admin order table.

import { Button } from "../../../components/ui/index.js";
import { moveLabel, nextStatusOf } from "./orderStatusFlow.js";

// Moves the order one step forward; cancelling is only offered on the detail page.
export default function NextStepButton({ order, isPending, isDisabled, onMove }) {
  const nextStatus = nextStatusOf(order.status);
  if (!nextStatus) return null;
  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => onMove(order, nextStatus)}
      isLoading={isPending}
      disabled={isDisabled}
      aria-label={`${moveLabel(nextStatus)}: order ${order.id}`}
    >
      {moveLabel(nextStatus)}
    </Button>
  );
}
