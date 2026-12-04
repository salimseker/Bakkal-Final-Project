// The list of visible toasts, drawn by ToastProvider. Pages do not render this
// directly; they call useToast() instead (see context/ToastContext.jsx).
// The list is a polite live region, so new messages are read out without
// interrupting. Each toast has a text prefix, an icon and a color.

import { classNames } from "./classNames.js";
import "./Toast.css";

const TOAST_LOOK = Object.freeze({
  success: Object.freeze({ icon: "✓", prefix: "Success:" }),
  error: Object.freeze({ icon: "!", prefix: "Error:" }),
  info: Object.freeze({ icon: "i", prefix: "Info:" }),
});

function ToastItem({ toast, onDismiss }) {
  const look = TOAST_LOOK[toast.type] ?? TOAST_LOOK.info;

  return (
    <li className={classNames("toast", `toast--${toast.type}`)}>
      <span className="toast__icon" aria-hidden="true">
        {look.icon}
      </span>
      <p className="toast__message">
        <span className="visually-hidden">{look.prefix} </span>
        {toast.message}
      </p>
      <button
        type="button"
        className="toast__close"
        onClick={() => onDismiss(toast.id)}
        aria-label="Dismiss notification"
      >
        <span aria-hidden="true">×</span>
      </button>
    </li>
  );
}

export default function ToastViewport({ toasts, onDismiss }) {
  return (
    <section className="toast-viewport" aria-label="Notifications">
      <ol className="toast-list" aria-live="polite">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
        ))}
      </ol>
    </section>
  );
}
