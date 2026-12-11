// Business rules shown by the shop. Same values as the server's
// server/src/config/businessRules.js; the server always has the final word.
// Money values are integer kuruş (₺1 = 100).

export const MIN_ORDER_AMOUNT = 15_000; // subtotal must be at least ₺150
export const DELIVERY_FEE = 2_990; // ₺29.90
export const FREE_DELIVERY_THRESHOLD = 40_000; // subtotal of ₺400 or more ships free

export const MAX_ADDRESSES_PER_USER = 5;
export const MIN_ITEM_QUANTITY = 1;
export const MAX_ITEM_QUANTITY = 99;
export const MAX_ORDER_NOTE_LENGTH = 250;

export const DEFAULT_LOW_STOCK_THRESHOLD = 10;

export const PAYMENT_METHODS = Object.freeze(["cash", "card"]);
export const PAYMENT_METHOD_LABELS = Object.freeze({
  cash: "Cash at the door",
  card: "Card at the door",
});

export const STOCK_STATUS = Object.freeze({ IN_STOCK: "in_stock", LOW: "low", OUT: "out" });

export const DEFAULT_PAGE_SIZE = 12;

// Product list (API.md §3, GET /api/products).
export const PRODUCT_SORTS = Object.freeze([
  { value: "newest", label: "Newest first" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "name_asc", label: "Name: A to Z" },
]);
export const DEFAULT_PRODUCT_SORT = "newest";
export const SEARCH_MAX_LENGTH = 50;
export const CATEGORY_SLUG_MAX_LENGTH = 60;
export const MAX_PRICE_FILTER = 10_000_000; // kuruş, the server's upper limit

export const PRODUCT_UNIT_LABELS = Object.freeze({
  piece: "piece",
  kg: "kg",
  g: "g",
  litre: "litre",
  ml: "ml",
  pack: "pack",
});
export const SEARCH_DEBOUNCE_MS = 300;
export const ORDER_REFRESH_INTERVAL_MS = 30_000;

export const CART_STORAGE_KEY = "bakkal-cart";
export const MAX_CART_ITEMS = 50; // different products in one cart (server limit)
export const COUPON_CODE_MAX_LENGTH = 40;
export const COUPON_CHECK_DEBOUNCE_MS = 400;

// Validation limits mirrored from API.md so forms can warn before sending.
export const NAME_MIN_LENGTH = 2;
export const NAME_MAX_LENGTH = 60;
export const EMAIL_MAX_LENGTH = 120;
export const PHONE_PATTERN = /^05\d{9}$/;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;
export const ADDRESS_LIMITS = Object.freeze({
  title: { min: 1, max: 30 },
  city: { min: 2, max: 40 },
  district: { min: 2, max: 40 },
  fullAddress: { min: 10, max: 250 },
});

export const ROLES = Object.freeze({ CUSTOMER: "customer", ADMIN: "admin" });
