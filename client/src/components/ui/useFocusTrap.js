// Keeps keyboard focus inside a container while it is active (used by Modal).
// On activation focus moves to the element marked data-autofocus, or to the
// container itself; on deactivation it returns to the element focused before.
// Use data-autofocus instead of React's autoFocus, so the return target is right.

import { useEffect } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

export function getFocusableElements(container) {
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR));
}

function moveFocusWithin(container, event) {
  const focusable = getFocusableElements(container);
  if (focusable.length === 0) {
    event.preventDefault();
    container.focus();
    return;
  }

  const index = focusable.indexOf(document.activeElement);
  const lastIndex = focusable.length - 1;

  if (event.shiftKey && index <= 0) {
    event.preventDefault();
    focusable[lastIndex].focus();
  } else if (!event.shiftKey && (index === -1 || index === lastIndex)) {
    event.preventDefault();
    focusable[0].focus();
  }
}

export function useFocusTrap(containerRef, isActive) {
  useEffect(() => {
    const container = containerRef.current;
    if (!isActive || !container) return undefined;

    const previouslyFocused = document.activeElement;
    const initialTarget = container.querySelector("[data-autofocus]") ?? container;
    initialTarget.focus();

    function handleKeyDown(event) {
      if (event.key === "Tab") moveFocusWithin(container, event);
    }

    container.addEventListener("keydown", handleKeyDown);
    return () => {
      container.removeEventListener("keydown", handleKeyDown);
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, [containerRef, isActive]);
}
