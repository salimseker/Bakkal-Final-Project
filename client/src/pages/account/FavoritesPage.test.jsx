import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useCartStore } from "../../store/cartStore.js";
import { useFavoritesStore } from "../../store/favoritesStore.js";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import FavoritesPage from "./FavoritesPage.jsx";

const CUSTOMER = { id: 3, name: "Ayşe", role: "customer" };

function makeProduct(id, name) {
  return {
    id,
    name,
    brand: null,
    imageUrl: null,
    unit: "piece",
    price: 2500,
    discountPrice: null,
    effectivePrice: 2500,
    stock: 20,
    lowStockThreshold: 10,
    stockStatus: "in_stock",
    category: { id: 1, name: "Pantry", slug: "pantry" },
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function renderFavorites() {
  return renderWithProviders(<FavoritesPage />, { route: "/favorites", auth: createAuth({ user: CUSTOMER }) });
}

beforeEach(() => {
  useFavoritesStore.getState().reset();
  useCartStore.setState({ items: [], couponCode: null });
});

afterEach(() => {
  vi.restoreAllMocks();
  useFavoritesStore.getState().reset();
});

describe("FavoritesPage", () => {
  test("lists the favorites with add to cart; removing a heart takes the card away", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) =>
      url === "/api/favorites"
        ? json({ data: [makeProduct(1, "Rice 1 kg"), makeProduct(2, "Bulgur 1 kg")] })
        : new Response(null, { status: 204 }),
    );
    renderFavorites();
    await act(() => useFavoritesStore.getState().load());

    expect(screen.getByText("2 products")).toBeInTheDocument();
    const list = screen.getByRole("region", { name: "Favorite products" });
    await userEvent.click(within(list).getByRole("button", { name: "Add to cart: Rice 1 kg" }));
    expect(useCartStore.getState().items[0]).toMatchObject({ productId: 1, quantity: 1 });

    await userEvent.click(within(list).getByRole("button", { name: "Favorite: Bulgur 1 kg" }));
    expect(within(list).queryByRole("link", { name: "Bulgur 1 kg" })).not.toBeInTheDocument();
    expect(screen.getByText("1 product")).toBeInTheDocument();
  });

  test("shows the empty state", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ data: [] }));
    renderFavorites();
    await act(() => useFavoritesStore.getState().load());

    expect(screen.getByText("No favorites yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse products" })).toHaveAttribute("href", "/products");
  });

  test("shows an error with Retry", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong." } }, 500))
      .mockResolvedValueOnce(json({ data: [makeProduct(1, "Rice 1 kg")] }));
    renderFavorites();
    await act(() => useFavoritesStore.getState().load());

    expect(screen.getByText("Could not load your favorites")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("link", { name: "Rice 1 kg" })).toBeInTheDocument();
  });
});
