// Access to toast notifications: toast.success / toast.error / toast.info / toast.dismiss.
//   const toast = useToast();
//   toast.success("Product saved");
// Must be used inside <ToastProvider> (already set up in App.jsx).

import { useContext } from "react";
import { ToastContext } from "../context/toast.js";

export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) {
    throw new Error("useToast must be used inside <ToastProvider>.");
  }
  return toast;
}
