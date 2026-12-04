// Business rules enforced by the server. All money values are integer kurus
// (1 TL = 100 kurus). The client keeps the same values in client/src/utils/constants.js.

export const MIN_ORDER_AMOUNT = 15_000; // subtotal must be at least 150 TL
export const DELIVERY_FEE = 2_990; // 29.90 TL
export const FREE_DELIVERY_THRESHOLD = 40_000; // subtotal of 400 TL or more ships free

export const MAX_ADDRESSES_PER_USER = 5;
export const MIN_ITEM_QUANTITY = 1;
export const MAX_ITEM_QUANTITY = 99;
export const MAX_ORDER_NOTE_LENGTH = 250;

export const DEFAULT_LOW_STOCK_THRESHOLD = 10;

// Login and register share one limit: 10 requests per 15 minutes per IP address.
export const AUTH_RATE_LIMIT_MAX = 10;
export const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;

export const ORDER_STATUSES = Object.freeze([
  "received",
  "preparing",
  "on_the_way",
  "delivered",
  "cancelled",
]);

export const PAYMENT_METHODS = Object.freeze(["cash", "card"]);

export const PRODUCT_UNITS = Object.freeze(["piece", "kg", "g", "litre", "ml", "pack"]);

// First order number created by the seed, so order numbers look real.
export const FIRST_ORDER_ID = 1_001;
