import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, test, vi } from "vitest";
import HomePage from "./HomePage.jsx";

const CATEGORIES = [
  { id: 1, name: "Bakery", slug: "bakery", icon: "🍞", productCount: 1 },
  { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs", icon: "🥛", productCount: 9 },
];

function makeProduct(id, overrides = {}) {
  return {
    id,
    name: `Product ${id}`,
    brand: "Brand",
    imageUrl: null,
    unit: "piece",
    price: 2000,
    discountPrice: null,
    effectivePrice: 2000,
    stock: 20,
    lowStockThreshold: 10,
    stockStatus: "in_stock",
    category: { id: 1, name: "Bakery", slug: "bakery" },
    ...overrides,
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function list(products) {
  return json({ data: products, meta: { page: 1, limit: 8, total: products.length, totalPages: 1 } });
}

/** routes: { categories, onSale, newest } → functions returning a Response. */
function mockApi(routes) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
    if (url.startsWith("/api/categories")) return routes.categories();
    if (url.includes("onSale=true")) return routes.onSale();
    return routes.newest();
  });
}

function renderHome() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
}

function section(name) {
  return screen.getByRole("region", { name });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("HomePage", () => {
  test("shows category tiles and both product rows", async () => {
    const fetchMock = mockApi({
      categories: () => json({ data: CATEGORIES }),
      onSale: () => list([makeProduct(1, { name: "Cheap Bread", discountPrice: 1500, effectivePrice: 1500 })]),
      newest: () => list([makeProduct(2, { name: "Fresh Milk" })]),
    });
    renderHome();

    expect(screen.getByRole("heading", { level: 1, name: "Welcome to Bakkal" })).toBeInTheDocument();
    const tile = await screen.findByRole("link", { name: /Dairy & Eggs/ });
    expect(tile).toHaveAttribute("href", "/products?category=dairy-eggs");
    expect(tile).toHaveTextContent("9 products");
    expect(screen.getByRole("link", { name: /Bakery/ })).toHaveTextContent("1 product");

    expect(await within(section("On sale")).findByRole("heading", { name: "Cheap Bread" })).toBeInTheDocument();
    expect(await within(section("New products")).findByRole("heading", { name: "Fresh Milk" })).toBeInTheDocument();

    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls).toContain("/api/products?onSale=true&limit=8");
    expect(urls).toContain("/api/products?sort=newest&limit=8");
  });

  test("links each row to the full list", () => {
    mockApi({ categories: () => json({ data: [] }), onSale: () => list([]), newest: () => list([]) });
    renderHome();

    expect(within(section("On sale")).getByRole("link", { name: /see all/i })).toHaveAttribute(
      "href",
      "/products?onSale=true",
    );
    expect(within(section("New products")).getByRole("link", { name: /see all/i })).toHaveAttribute(
      "href",
      "/products",
    );
  });

  test("shows empty messages when there is nothing to show", async () => {
    mockApi({ categories: () => json({ data: [] }), onSale: () => list([]), newest: () => list([]) });
    renderHome();

    expect(await screen.findByText("No categories yet.")).toBeInTheDocument();
    expect(await screen.findByText("Nothing is on sale right now.")).toBeInTheDocument();
    expect(await screen.findByText("No products yet. Please come back soon.")).toBeInTheDocument();
  });

  test("a failing section shows Retry and the others still load", async () => {
    let saleAttempts = 0;
    mockApi({
      categories: () => json({ data: CATEGORIES }),
      onSale: () => {
        saleAttempts += 1;
        return saleAttempts === 1
          ? json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } }, 500)
          : list([makeProduct(3, { name: "Sale Tea" })]);
      },
      newest: () => list([makeProduct(2, { name: "Fresh Milk" })]),
    });
    renderHome();

    const onSale = section("On sale");
    expect(await within(onSale).findByText("Could not load “On sale”")).toBeInTheDocument();
    expect(await within(section("New products")).findByRole("heading", { name: "Fresh Milk" })).toBeInTheDocument();

    await userEvent.click(within(onSale).getByRole("button", { name: "Retry" }));
    expect(await within(onSale).findByRole("heading", { name: "Sale Tea" })).toBeInTheDocument();
  });
});
