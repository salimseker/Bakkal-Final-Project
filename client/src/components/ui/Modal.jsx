// Accessible dialog rendered in a portal. Traps focus, closes on Esc, on the
// close button and on a backdrop click, locks page scroll and returns focus
// to the element that opened it.
//   <Modal isOpen={isOpen} onClose={close} title="New category"
//          footer={<><Button variant="secondary" onClick={close}>Cancel</Button>
//                    <Button type="submit" form="category-form">Save</Button></>}>
//     <form id="category-form" onSubmit={save}>
//       <Field label="Name" data-autofocus ... />
//     </form>
//   </Modal>
// Put data-autofocus on the element that should get focus first.
// size: "sm" | "md" | "lg"

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { classNames } from "./classNames.js";
import { useFocusTrap } from "./useFocusTrap.js";
import "./Modal.css";

function useBodyScrollLock(isActive) {
  useEffect(() => {
    if (!isActive) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isActive]);
}

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = "md",
  role = "dialog",
  descriptionId,
  closeOnBackdrop = true,
  className,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useFocusTrap(dialogRef, isOpen);
  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  function handleKeyDown(event) {
    if (event.key !== "Escape") return;
    // Stop here so an outer modal does not close too.
    event.stopPropagation();
    onClose();
  }

  function handleBackdropClick(event) {
    if (closeOnBackdrop && event.target === event.currentTarget) onClose();
  }

  return createPortal(
    <div className="modal-backdrop" onClick={handleBackdropClick}>
      <div
        ref={dialogRef}
        className={classNames("modal", `modal--${size}`, className)}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <header className="modal__header">
          <h2 id={titleId} className="modal__title">
            {title}
          </h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Close">
            <span aria-hidden="true">×</span>
          </button>
        </header>
        <div className="modal__body">{children}</div>
        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}
