import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, test } from "vitest";
import { useCartStore } from "../../store/cartStore.js";
import PriceTag from "./PriceTag.jsx";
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

function renderCard(product = MILK) {
  return render(
    <MemoryRouter>
      <ProductCard product={product} />
    </MemoryRouter>,
  );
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
});
