// The shopping cart: a Zustand store saved in localStorage, so it works for
// guests and survives a reload. Prices are integer kuruş: the effective price
// (discount included) the customer last saw. The server re-checks everything
// on the cart page and when the order is placed. The applied coupon code is
// kept here too, so it survives a reload; the cart page checks it again.
//
//   const items = useCartStore((state) => state.items);
//   const add = useCartStore((state) => state.add);
//   const count = useCartStore(selectCartCount);

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  CART_STORAGE_KEY,
  COUPON_CODE_MAX_LENGTH,
  MAX_CART_ITEMS,
  MAX_ITEM_QUANTITY,
  MIN_ITEM_QUANTITY,
} from "../utils/constants.js";

export { CART_STORAGE_KEY };
const CART_STORAGE_VERSION = 1;

/** The most of one product that can be in the cart. */
export function maxQuantityFor(stock) {
  return Math.max(0, Math.min(Math.trunc(Number(stock)) || 0, MAX_ITEM_QUANTITY));
}

function clampQuantity(quantity, stock) {
  const whole = Math.trunc(Number(quantity)) || 0;
  return Math.min(Math.max(whole, MIN_ITEM_QUANTITY), maxQuantityFor(stock));
}

/** Builds a cart line from a Product of the API. */
function toCartItem(product, quantity) {
  return {
    productId: product.id,
    name: product.name,
    price: product.effectivePrice ?? product.discountPrice ?? product.price,
    imageUrl: product.imageUrl ?? null,
    quantity,
    stock: product.stock,
  };
}

function isPositiveInteger(value) {
  return Number.isInteger(value) && value > 0;
}

/** Keeps only well-formed lines (localStorage can be edited by hand). */
function sanitizeItems(items) {
  if (!Array.isArray(items)) return [];
  return items
    .filter(
      (item) =>
        item &&
        isPositiveInteger(item.productId) &&
        typeof item.name === "string" &&
        isPositiveInteger(item.price) &&
        maxQuantityFor(item.stock) > 0,
    )
    .map((item) => ({ ...item, quantity: clampQuantity(item.quantity, item.stock) }));
}

function sanitizeCouponCode(code) {
  return typeof code === "string" && code.trim() && code.length <= COUPON_CODE_MAX_LENGTH ? code : null;
}

function addItem(items, product, quantity) {
  const existing = items.find((item) => item.productId === product.id);
  if (!existing) {
    if (items.length >= MAX_CART_ITEMS) return items;
    return [...items, toCartItem(product, clampQuantity(quantity, product.stock))];
  }

  const updated = toCartItem(product, clampQuantity(existing.quantity + quantity, product.stock));
  return items.map((item) => (item.productId === product.id ? updated : item));
}

/** Turns the lines of POST /api/cart/validate into cart lines. */
function itemsFromValidation(validatedItems) {
  return validatedItems
    .filter((line) => line.product && line.quantity > 0)
    .map((line) => toCartItem(line.product, clampQuantity(line.quantity, line.product.stock)));
}

export const useCartStore = create(
  persist(
    (set) => ({
      items: [],
      couponCode: null,

      /**
       * Adds `quantity` of a product; the total never goes over its stock or 99.
       * A new product is not added when the cart already has 50 products.
       */
      add: (product, quantity = MIN_ITEM_QUANTITY) => {
        if (maxQuantityFor(product.stock) === 0) return;
        set((state) => ({ items: addItem(state.items, product, quantity) }));
      },

      /** Sets the quantity of a line; 0 or less removes it. */
      setQuantity: (productId, quantity) =>
        set((state) => ({
          items:
            quantity < MIN_ITEM_QUANTITY
              ? state.items.filter((item) => item.productId !== productId)
              : state.items.map((item) =>
                  item.productId === productId
                    ? { ...item, quantity: clampQuantity(quantity, item.stock) }
                    : item,
                ),
        })),

      remove: (productId) =>
        set((state) => ({ items: state.items.filter((item) => item.productId !== productId) })),

      clear: () => set({ items: [], couponCode: null }),

      setCouponCode: (couponCode) => set({ couponCode }),

      /** Replaces the cart with the corrected lines the server sent back. */
      replaceFromValidation: (validatedItems) => set({ items: itemsFromValidation(validatedItems) }),
    }),
    {
      name: CART_STORAGE_KEY,
      version: CART_STORAGE_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ items: state.items, couponCode: state.couponCode }),
      merge: (persisted, current) => ({
        ...current,
        items: sanitizeItems(persisted?.items),
        couponCode: sanitizeCouponCode(persisted?.couponCode),
      }),
    },
  ),
);

/** True when no new product can be added (50 different products). */
export const selectIsCartFull = (state) => state.items.length >= MAX_CART_ITEMS;

/** Number of different products in the cart (the NavBar badge). */
export const selectCartCount = (state) => state.items.length;

/** Sum of price × quantity in kuruş, before delivery and coupons. */
export const selectSubtotal = (state) =>
  state.items.reduce((sum, item) => sum + item.price * item.quantity, 0);

/** Quantity of one product in the cart, 0 when it is not there. */
export function selectQuantityOf(productId) {
  return (state) => state.items.find((item) => item.productId === productId)?.quantity ?? 0;
}
