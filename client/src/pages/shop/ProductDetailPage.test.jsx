import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import ProductDetailPage from "./ProductDetailPage.jsx";

const MILK = {
  id: 17,
  name: "Whole Milk 1 L",
  brand: "Example Dairy",
  barcode: "8690000000017",
  description: "Fresh whole milk.\nKeep refrigerated.",
  imageUrl: null,
  unit: "litre",
  price: 4990,
  discountPrice: 4250,
  effectivePrice: 4250,
  stock: 3,
  lowStockThreshold: 10,
  stockStatus: "low",
  isActive: true,
  category: { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs" },
  related: [
    {
      id: 18,
      name: "Butter 250 g",
      brand: "Example Dairy",
      imageUrl: null,
      unit: "pack",
      price: 9900,
      discountPrice: null,
      effectivePrice: 9900,
      stock: 0,
      lowStockThreshold: 10,
      stockStatus: "out",
      category: { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs" },
    },
  ],
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function mockProduct(answer) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => answer(url));
}

function CurrentLocation() {
  const location = useLocation();
  return <p data-testid="location">{`${location.pathname}${location.search}`}</p>;
}

function renderDetail(route = "/products/17", options = {}) {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/products/:id" element={<ProductDetailPage />} />
        <Route path="*" element={null} />
      </Routes>
      <CurrentLocation />
    </>,
    { route, ...options },
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ProductDetailPage", () => {
  test("shows the product with breadcrumb, price, stock, description and related products", async () => {
    const fetchMock = mockProduct(() => json({ data: MILK }));
    renderDetail();

    expect(screen.getByRole("status")).toHaveTextContent("Loading product…");
    expect(await screen.findByRole("heading", { level: 1, name: "Whole Milk 1 L" })).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/products/17");

    const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(breadcrumb).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(within(breadcrumb).getByRole("link", { name: "Dairy & Eggs" })).toHaveAttribute(
      "href",
      "/products?category=dairy-eggs",
    );
    expect(within(breadcrumb).getByText("Whole Milk 1 L")).toHaveAttribute("aria-current", "page");

    expect(screen.getByText("Example Dairy", { selector: ".product-detail__brand" })).toBeInTheDocument();
    expect(screen.getByText("15% off")).toBeInTheDocument();
    expect(screen.getAllByText(/Sale price/)[0].parentElement).toHaveTextContent("₺42,50");
    expect(screen.getByText("Only 3 left")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Whole Milk 1 L" })).toBeInTheDocument();
    expect(screen.getByText(/Keep refrigerated/)).toBeInTheDocument();

    const related = screen.getByRole("region", { name: "You may also like" });
    expect(within(related).getByRole("link", { name: "Butter 250 g" })).toHaveAttribute("href", "/products/18");
    expect(within(related).getByText("Out of stock")).toBeInTheDocument();
  });

  test("shows the not-found view for a missing product", async () => {
    mockProduct(() => json({ error: { code: "NOT_FOUND", message: "Product not found." } }, 404));
    renderDetail("/products/999");

    expect(await screen.findByRole("heading", { level: 1, name: "Product not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse products" })).toHaveAttribute("href", "/products");
  });

  test("shows the not-found view for an id that is not a number, without a request", () => {
    const fetchMock = mockProduct(() => json({ data: MILK }));
    renderDetail("/products/abc");

    expect(screen.getByRole("heading", { level: 1, name: "Product not found" })).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("shows an error with Retry for other failures", async () => {
    let attempt = 0;
    mockProduct(() => {
      attempt += 1;
      return attempt === 1
        ? json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } }, 500)
        : json({ data: MILK });
    });
    renderDetail();

    expect(await screen.findByText("Could not load this product")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Whole Milk 1 L" })).toBeInTheDocument();
  });

  test("keeps the quantity between 1 and the stock", async () => {
    mockProduct(() => json({ data: MILK }));
    renderDetail();
    const quantity = await screen.findByRole("spinbutton", { name: "Quantity" });

    await userEvent.clear(quantity);
    await userEvent.type(quantity, "50");
    await userEvent.tab();
    expect(quantity).toHaveValue(3);

    await userEvent.clear(quantity);
    await userEvent.type(quantity, "0");
    await userEvent.tab();
    expect(quantity).toHaveValue(1);
  });

  test("an out-of-stock product cannot be added to the cart", async () => {
    mockProduct(() => json({ data: { ...MILK, stock: 0, stockStatus: "out" } }));
    renderDetail();

    expect(await screen.findByText("This product is out of stock right now.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add to cart" })).not.toBeInTheDocument();
  });

  test("the favorite button sends a guest to login and back", async () => {
    mockProduct(() => json({ data: MILK }));
    renderDetail();

    await userEvent.click(await screen.findByRole("button", { name: /add to favorites/i }));

    expect(screen.getByTestId("location")).toHaveTextContent("/login?next=%2Fproducts%2F17");
  });

  test("the favorite button stays on the page for a logged-in customer", async () => {
    mockProduct(() => json({ data: MILK }));
    renderDetail("/products/17", { auth: createAuth({ user: { id: 3, name: "Ayşe", role: "customer" } }) });

    await userEvent.click(await screen.findByRole("button", { name: /add to favorites/i }));

    expect(screen.getByTestId("location")).toHaveTextContent("/products/17");
  });
});
