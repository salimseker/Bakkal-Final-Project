import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, test, vi } from "vitest";
import { useFavoritesStore } from "../../store/favoritesStore.js";
import { useCartStore } from "../../store/cartStore.js";
import PriceTag from "./PriceTag.jsx";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import ProductCard from "./ProductCard.jsx";
import StockBadge from "./StockBadge.jsx";
import { discountPercent, stockLabel } from "./productDisplay.js";

const MILK = {
  id: 17,
  name: "Whole Milk 1 L",
  brand: "Example Dairy",
  imageUrl: "https://example.com/milk.jpg",
  unit: "litre",
  price: 4990,
  discountPrice: 4250,
  effectivePrice: 4250,
  stock: 3,
  lowStockThreshold: 10,
  stockStatus: "low",
  category: { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs" },
};

function renderCard(product = MILK, options = {}) {
  return renderWithProviders(<ProductCard product={product} />, options);
}

describe("productDisplay helpers", () => {
  test("discountPercent rounds and is 0 without a discount", () => {
    expect(discountPercent(4990, 4250)).toBe(15);
    expect(discountPercent(4990, null)).toBe(0);
    expect(discountPercent(4990, 4990)).toBe(0);
  });

  test("stockLabel names every status", () => {
    expect(stockLabel("out", 0)).toBe("Out of stock");
    expect(stockLabel("low", 3)).toBe("Only 3 left");
    expect(stockLabel("in_stock", 40)).toBe("In stock");
  });
});

describe("PriceTag", () => {
  test("crosses out the old price when there is a discount", () => {
    const { container } = render(<PriceTag price={4990} discountPrice={4250} unit="litre" />);

    expect(container.querySelector("del")).toHaveTextContent("Old price: ₺49,90");
    expect(screen.getByText(/Sale price/).parentElement).toHaveTextContent("Sale price: ₺42,50");
    expect(screen.getByText("per litre")).toBeInTheDocument();
  });

  test("shows a single price without a discount", () => {
    const { container } = render(<PriceTag price={1500} />);

    expect(container.querySelector("del")).toBeNull();
    expect(container).toHaveTextContent("Price: ₺15,00");
  });
});

describe("StockBadge", () => {
  test("uses text, not only color", () => {
    render(<StockBadge stockStatus="out" stock={0} />);
    expect(screen.getByText("Out of stock")).toBeInTheDocument();
  });
});

describe("ProductCard", () => {
  test("links the name to the detail page and shows price, sale and stock", () => {
    renderCard();

    expect(screen.getByRole("heading", { name: "Whole Milk 1 L" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Whole Milk 1 L" })).toHaveAttribute("href", "/products/17");
    expect(screen.getByText("15% off")).toBeInTheDocument();
    expect(screen.getByText("Only 3 left")).toBeInTheDocument();
    expect(screen.getByText("Dairy & Eggs")).toBeInTheDocument();
    expect(screen.getByText("Example Dairy")).toBeInTheDocument();
  });

  test("shows a placeholder when the image is missing or fails", () => {
    const { container } = renderCard();
    fireEvent.error(container.querySelector("img"));

    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".product-image--placeholder")).toBeInTheDocument();
  });

  test("Add to cart becomes a stepper and an out-of-stock card has no cart control", async () => {
    useCartStore.setState({ items: [] });
    const { unmount } = renderCard();
    await userEvent.click(screen.getByRole("button", { name: "Add to cart: Whole Milk 1 L" }));

    expect(screen.getByRole("group", { name: "Quantity of Whole Milk 1 L" })).toHaveTextContent("1");
    expect(useCartStore.getState().items).toHaveLength(1);
    unmount();

    renderCard({ ...MILK, id: 18, stock: 0, stockStatus: "out" });
    expect(screen.queryByRole("button", { name: /add to cart/i })).not.toBeInTheDocument();
    useCartStore.setState({ items: [] });
  });

  test("the heart sends a guest to login and back", async () => {
    function CurrentLocation() {
      const location = useLocation();
      return <p data-testid="location">{location.pathname + location.search}</p>;
    }
    renderWithProviders(
      <Routes>
        <Route path="/products" element={<ProductCard product={MILK} />} />
        <Route path="*" element={<CurrentLocation />} />
      </Routes>,
      { route: "/products?category=dairy-eggs" },
    );
    await userEvent.click(screen.getByRole("button", { name: "Favorite: Whole Milk 1 L" }));
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/login?next=%2Fproducts%3Fcategory%3Ddairy-eggs",
    );
  });

  test("the heart toggles a favorite for a customer and undoes it when the server fails", async () => {
    useFavoritesStore.getState().reset();
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: "INTERNAL_ERROR", message: "Something went wrong." } }), {
          status: 500,
        }),
      );
    renderCard(MILK, { auth: createAuth({ user: { id: 3, name: "Ayşe", role: "customer" } }) });
    const heart = screen.getByRole("button", { name: "Favorite: Whole Milk 1 L" });
    expect(heart).toHaveAttribute("aria-pressed", "false");

    await userEvent.click(heart);
    expect(heart).toHaveAttribute("aria-pressed", "true");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/favorites/17");
    expect(fetchMock.mock.calls[0][1].method).toBe("PUT");
    expect(await screen.findByText("Whole Milk 1 L was added to your favorites.")).toBeInTheDocument();

    await userEvent.click(heart);
    expect(await screen.findByText("Something went wrong.")).toBeInTheDocument();
    expect(fetchMock.mock.calls[1][1].method).toBe("DELETE");
    expect(heart).toHaveAttribute("aria-pressed", "true");
    useFavoritesStore.getState().reset();
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});
