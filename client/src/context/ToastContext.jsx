// Toast notifications for the whole app. <ToastProvider> wraps the routes in
// App.jsx; components call the useToast() hook:
//   const toast = useToast();
//   toast.success("Added to cart");
//   toast.error(error.message);
//   toast.info("Your order is on the way", { duration: 8000 });
// Every toast hides itself after a few seconds and can be closed by hand.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ToastViewport from "../components/ui/Toast.jsx";
import { MAX_VISIBLE_TOASTS, TOAST_DURATION_MS, ToastContext } from "./toast.js";

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const nextIdRef = useRef(1);

  const dismiss = useCallback((id) => {
    clearTimeout(timersRef.current.get(id));
    timersRef.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (type, message, { duration = TOAST_DURATION_MS[type] } = {}) => {
      const id = nextIdRef.current;
      nextIdRef.current += 1;

      setToasts((current) => [...current, { id, type, message }].slice(-MAX_VISIBLE_TOASTS));
      timersRef.current.set(
        id,
        setTimeout(() => dismiss(id), duration),
      );
      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({
      success: (message, options) => show("success", message, options),
      error: (message, options) => show("error", message, options),
      info: (message, options) => show("info", message, options),
      dismiss,
    }),
    [show, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}
