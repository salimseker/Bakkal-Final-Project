// Readable error box with an optional Retry button. Announced to screen readers.
//   <ErrorMessage message={error.message} onRetry={reload} />
//   <ErrorMessage title="Could not load your orders" message={error.message} onRetry={reload} />

import Button from "./Button.jsx";
import { classNames } from "./classNames.js";
import "./ErrorMessage.css";

export default function ErrorMessage({
  title = "Something went wrong",
  message,
  onRetry,
  retryLabel = "Retry",
  className,
}) {
  return (
    <div className={classNames("error-message", className)} role="alert">
      <div className="error-message__body">
        <p className="error-message__title">{title}</p>
        {message && <p className="error-message__text">{message}</p>}
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="error-message__retry">
          {retryLabel}
        </Button>
      )}
    </div>
  );
}
