// Toast context object and settings, kept apart from ToastProvider so that
// fast refresh keeps working (a component file should export components only).

import { createContext } from "react";

export const TOAST_DURATION_MS = Object.freeze({ success: 4000, info: 4000, error: 6000 });
export const MAX_VISIBLE_TOASTS = 4;

export const ToastContext = createContext(null);
