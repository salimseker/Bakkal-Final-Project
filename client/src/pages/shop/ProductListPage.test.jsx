import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useLocation } from "react-router";
import { afterEach, describe, expect, test, vi } from "vitest";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import ProductListPage from "./ProductListPage.jsx";

const CATEGORIES = [{ id: 2, name: "Dairy & Eggs", slug: "dairy-eggs", icon: "🥛", productCount: 9 }];

function makeProduct(id, overrides = {}) {
  return {
    id,
    name: `Product ${id}`,
    brand: "Brand",
    imageUrl: null,
    unit: "piece",
    price: 1000 + id,
    discountPrice: null,
    effectivePrice: 1000 + id,
    stock: 20,
    lowStockThreshold: 10,
    stockStatus: "in_stock",
    category: { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs" },
    ...overrides,
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function productPage(products, { page = 1, total = products.length, totalPages = 1 } = {}) {
  return json({ data: products, meta: { page, limit: 12, total, totalPages } });
}

/** Answers /api/categories with CATEGORIES and /api/products with `answerProducts(url)`. */
function mockApi(answerProducts) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
    if (url.startsWith("/api/categories")) return json({ data: CATEGORIES });
    return answerProducts(url);
  });
}

function productCalls(fetchMock) {
  return fetchMock.mock.calls.map(([url]) => url).filter((url) => url.startsWith("/api/products"));
}

function CurrentLocation() {
  const location = useLocation();
  return <p data-testid="location">{location.search}</p>;
}

function renderPage(route = "/products") {
  return renderWithProviders(
    <>
      <ProductListPage />
      <CurrentLocation />
    </>,
    { route },
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ProductListPage", () => {
  test("shows the products with their count", async () => {
    mockApi(() => productPage([makeProduct(1), makeProduct(2)]));
    renderPage();

    expect(screen.getByText("Loading products…")).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Product 1" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Product 2" })).toBeInTheDocument();
    expect(screen.getByText("2 products")).toHaveAttribute("role", "status");
    expect(screen.getByRole("heading", { level: 1, name: "Products" })).toBeInTheDocument();
  });

  test("sends the URL filters to the API with prices in kuruş", async () => {
    const fetchMock = mockApi(() => productPage([makeProduct(1)]));
    renderPage("/products?category=dairy-eggs&onSale=true&minPrice=20&maxPrice=42.5&sort=price_asc&page=2");

    expect(await screen.findByRole("heading", { level: 1, name: "Dairy & Eggs" })).toBeInTheDocument();
    expect(productCalls(fetchMock)[0]).toBe(
      "/api/products?category=dairy-eggs&sort=price_asc&onSale=true&minPrice=2000&maxPrice=4250&page=2&limit=12",
    );
    expect(screen.getByRole("checkbox", { name: "On sale" })).toBeChecked();
    expect(screen.getByLabelText("Min")).toHaveValue(20);
    expect(screen.getByLabelText("Sort by")).toHaveValue("price_asc");
  });

  test("writes a changed filter to the URL and goes back to page 1", async () => {
    const fetchMock = mockApi(() => productPage([makeProduct(1)]));
    renderPage("/products?q=milk&page=3");
    await screen.findByRole("heading", { name: "Product 1" });

    await userEvent.click(screen.getByRole("checkbox", { name: "In stock" }));

    expect(screen.getByTestId("location")).toHaveTextContent("?q=milk&inStock=true");
    await screen.findByRole("heading", { name: "Product 1" });
    expect(productCalls(fetchMock).at(-1)).toBe("/api/products?q=milk&sort=newest&inStock=true&page=1&limit=12");
  });

  test("a category chip keeps the other filters and goes back to page 1", async () => {
    mockApi(() => productPage([makeProduct(1)], { total: 30, totalPages: 3 }));
    renderPage("/products?onSale=true&page=2");
    await screen.findByRole("heading", { name: "Product 1" });

    const chips = screen.getByRole("navigation", { name: "Categories" });
    await userEvent.click(within(chips).getByRole("link", { name: "Dairy & Eggs" }));

    expect(screen.getByTestId("location")).toHaveTextContent("?category=dairy-eggs&onSale=true");
    expect(within(chips).getByRole("link", { name: "Dairy & Eggs" })).toHaveAttribute("aria-current", "true");
  });

  test("changes the page with the pagination", async () => {
    mockApi(() => productPage([makeProduct(1)], { total: 30, totalPages: 3 }));
    renderPage("/products?onSale=true");
    await screen.findByRole("heading", { name: "Product 1" });

    await userEvent.click(screen.getByRole("button", { name: "Page 2" }));

    expect(screen.getByTestId("location")).toHaveTextContent("?onSale=true&page=2");
  });

  test("shows the empty state and clears the filters", async () => {
    mockApi(() => productPage([]));
    renderPage("/products?q=caviar&sort=name_asc");

    expect(await screen.findByText("No products match your filters")).toBeInTheDocument();
    const results = screen.getByRole("region", { name: "Products" });
    await userEvent.click(within(results).getByRole("button", { name: "Clear filters" }));

    expect(screen.getByTestId("location")).toHaveTextContent("?sort=name_asc");
  });

  test("shows an error with Retry that loads again", async () => {
    let attempt = 0;
    mockApi(() => {
      attempt += 1;
      return attempt === 1
        ? json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } }, 500)
        : productPage([makeProduct(5)]);
    });
    renderPage();

    expect(await screen.findByText("Could not load products")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("heading", { name: "Product 5" })).toBeInTheDocument();
  });

  test("Retry also loads the categories again when they failed", async () => {
    let isServerUp = false;
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (!isServerUp) throw new TypeError("Failed to fetch");
      if (url.startsWith("/api/categories")) return json({ data: CATEGORIES });
      return productPage([makeProduct(1)]);
    });
    renderPage();

    expect(await screen.findByText("Categories could not be loaded.")).toBeInTheDocument();
    isServerUp = true;
    await userEvent.click(await screen.findByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("option", { name: "Dairy & Eggs" })).toBeInTheDocument();
    expect(screen.queryByText("Categories could not be loaded.")).not.toBeInTheDocument();
  });
});
