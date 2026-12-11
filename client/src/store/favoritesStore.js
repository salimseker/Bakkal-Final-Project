// Favorite products of the logged-in customer: one shared list, so every heart
// button and the Favorites page agree. Not persisted; the server is the source.
// MainLayout loads it when a customer logs in and resets it on logout.
// Toggling is optimistic: the heart changes at once and changes back if the
// server says no.
//   const isFavorite = useFavoritesStore(selectIsFavorite(product.id));
//   const toggle = useFavoritesStore((state) => state.toggle);

import { create } from "zustand";
import { addFavorite, listFavorites, removeFavorite } from "../api/account.js";

const INITIAL_STATE = Object.freeze({
  products: [],
  status: "idle", // "idle" | "loading" | "ready" | "error"
  error: null,
});

// Only the newest load may write its answer (a logout can start a new one).
let loadVersion = 0;

export const useFavoritesStore = create((set, get) => ({
  ...INITIAL_STATE,

  load: async () => {
    loadVersion += 1;
    const version = loadVersion;
    set({ status: "loading", error: null });
    try {
      const products = await listFavorites();
      if (version === loadVersion) set({ products, status: "ready" });
    } catch (error) {
      if (version === loadVersion) set({ status: "error", error });
    }
  },

  reset: () => {
    loadVersion += 1;
    set(INITIAL_STATE);
  },

  /** Adds or removes a product. Resolves to true when it is now a favorite. Throws ApiError. */
  toggle: async (fullProduct) => {
    // The detail page sends related products too; the list does not need them.
    const { related: _related, ...product } = fullProduct;
    const wasFavorite = get().products.some((item) => item.id === product.id);
    const without = (products) => products.filter((item) => item.id !== product.id);

    set((state) => ({ products: wasFavorite ? without(state.products) : [product, ...state.products] }));
    try {
      await (wasFavorite ? removeFavorite(product.id) : addFavorite(product.id));
      return !wasFavorite;
    } catch (error) {
      set((state) => ({
        products: wasFavorite ? [product, ...without(state.products)] : without(state.products),
      }));
      throw error;
    }
  },
}));

export function selectIsFavorite(productId) {
  return (state) => state.products.some((item) => item.id === productId);
}
