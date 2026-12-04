// Yes / no question before a destructive or important action.
// Focus starts on Cancel, the safe choice. While isConfirming is true the
// buttons are locked and the dialog cannot be closed.
//   <ConfirmDialog
//     isOpen={isConfirmOpen}
//     title="Cancel this order?"
//     message="The items go back to stock. This cannot be undone."
//     confirmLabel="Cancel order"
//     cancelLabel="Keep order"
//     isConfirming={isCancelling}
//     onConfirm={cancelOrder}
//     onCancel={() => setIsConfirmOpen(false)}
//   />
// tone: "danger" (red confirm button, default) | "primary"

import { useId } from "react";
import Button from "./Button.jsx";
import Modal from "./Modal.jsx";

export default function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  isConfirming = false,
  onConfirm,
  onCancel,
}) {
  const messageId = useId();

  function handleClose() {
    if (!isConfirming) onCancel();
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      size="sm"
      role="alertdialog"
      descriptionId={message ? messageId : undefined}
      closeOnBackdrop={!isConfirming}
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={isConfirming} data-autofocus>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm} isLoading={isConfirming}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {message && <p id={messageId}>{message}</p>}
    </Modal>
  );
}
