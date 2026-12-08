import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { listAdminProducts, updateAdminProduct } from "../../api/admin/products.js";
import { listCategories } from "../../api/catalog.js";
import { ApiError } from "../../api/http.js";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import LowStockPage from "./LowStockPage.jsx";
import ProductsPage from "./ProductsPage.jsx";

vi.mock("../../api/admin/products.js", () => ({
  listAdminProducts: vi.fn(),
  updateAdminProduct: vi.fn(),
}));
vi.mock("../../api/catalog.js", () => ({ listCategories: vi.fn() }));

const DAIRY = { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs" };

function makeProduct(overrides) {
  return {
    id: 1,
    name: "Whole Milk 1 L",
    brand: "Example Dairy",
    imageUrl: null,
    price: 4990,
    discountPrice: null,
    stock: 34,
    lowStockThreshold: 10,
    stockStatus: "in_stock",
    isActive: true,
    category: DAIRY,
    ...overrides,
  };
}

const MILK = makeProduct({ discountPrice: 4250 });
const EGGS = makeProduct({ id: 2, name: "Eggs 10 pcs", brand: null, stock: 3, stockStatus: "low" });
const CHEESE = makeProduct({ id: 3, name: "White Cheese", stock: 0, stockStatus: "out", isActive: false });

function envelope(products, { page = 1, totalPages = 1 } = {}) {
  return { data: products, meta: { page, limit: 20, total: products.length, totalPages } };
}

function LocationDisplay() {
  const location = useLocation();
  return <output data-testid="location">{location.search}</output>;
}

function renderPage(route = "/admin/products") {
  return renderWithProviders(
    <Routes>
      <Route
        path="/admin/products"
        element={
          <>
            <ProductsPage />
            <LocationDisplay />
          </>
        }
      />
      <Route path="/admin/low-stock" element={<LowStockPage />} />
    </Routes>,
    { route },
  );
}

// Looks only at the name column, so toasts and other text never match.
function findProductName(name) {
  return screen.findByText(name, { selector: ".product-name__title" });
}

function rowOf(name) {
  return screen.getByText(new RegExp(name), { selector: ".product-name__title" }).closest("tr");
}

beforeEach(() => {
  vi.clearAllMocks();
  listCategories.mockResolvedValue({ data: [{ ...DAIRY, icon: "🥛", productCount: 3 }] });
  listAdminProducts.mockResolvedValue(envelope([MILK, EGGS, CHEESE]));
});

describe("ProductsPage", () => {
  test("lists products with price, stock level and visibility", async () => {
    renderPage();

    expect(await findProductName("Whole Milk 1 L")).toBeInTheDocument();
    expect(within(rowOf("Whole Milk")).getByText("₺49,90").closest("del")).toBeInTheDocument();
    expect(within(rowOf("Whole Milk")).getByText("₺42,50")).toBeInTheDocument();
    expect(within(rowOf("Eggs")).getByText("Low stock")).toBeInTheDocument();
    expect(within(rowOf("White Cheese")).getByText("Out of stock")).toBeInTheDocument();
    expect(within(rowOf("White Cheese")).getByText("Hidden")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit Whole Milk 1 L" })).toHaveAttribute("href", "/admin/products/1/edit");
    expect(screen.getByText("Showing 1–3 of 3 products")).toBeInTheDocument();
  });

  test("reads the filters from the URL", async () => {
    renderPage("/admin/products?q=milk&category=2&stock=low&active=false&page=2");

    await findProductName("Whole Milk 1 L");
    expect(listAdminProducts).toHaveBeenCalledWith(
      { q: "milk", category: "2", stock: "low", active: "false", page: 2, limit: 20 },
      expect.anything(),
    );
    expect(screen.getByLabelText("Search")).toHaveValue("milk");
    expect(screen.getByLabelText("Stock")).toHaveValue("low");
    expect(await screen.findByRole("option", { name: "Dairy & Eggs" })).toBeInTheDocument();
    expect(screen.getByLabelText("Category")).toHaveValue("2");
  });

  test("puts a changed filter in the URL and goes back to page 1", async () => {
    renderPage("/admin/products?page=3");
    await findProductName("Whole Milk 1 L");

    await userEvent.selectOptions(screen.getByLabelText("Stock"), "out");

    expect(screen.getByTestId("location")).toHaveTextContent("?stock=out");
    await waitFor(() =>
      expect(listAdminProducts).toHaveBeenLastCalledWith(expect.objectContaining({ stock: "out", page: 1 }), expect.anything()),
    );
  });

  test("searches once the admin stops typing", async () => {
    renderPage();
    await findProductName("Whole Milk 1 L");

    await userEvent.type(screen.getByLabelText("Search"), "süt");

    await waitFor(() => expect(screen.getByTestId("location")).toHaveTextContent("?q=s%C3%BCt"));
    expect(listAdminProducts).toHaveBeenLastCalledWith(expect.objectContaining({ q: "süt" }), expect.anything());
  });

  test("changes the page through the pagination", async () => {
    listAdminProducts.mockResolvedValue(envelope([MILK], { totalPages: 3 }));
    renderPage();
    await findProductName("Whole Milk 1 L");

    await userEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByTestId("location")).toHaveTextContent("?page=2");
  });

  test("saves a new stock value from the row", async () => {
    updateAdminProduct.mockResolvedValue({ ...EGGS, stock: 50, stockStatus: "in_stock" });
    renderPage();
    await findProductName("Eggs 10 pcs");
    const input = screen.getByLabelText("Stock of Eggs 10 pcs");

    await userEvent.clear(input);
    await userEvent.type(input, "50{Enter}");

    expect(updateAdminProduct).toHaveBeenCalledWith(2, { stock: 50 });
    expect(await screen.findByText("Stock of Eggs 10 pcs is now 50.")).toBeInTheDocument();
    expect(within(rowOf("Eggs")).queryByText("Low stock")).not.toBeInTheDocument();
  });

  test("does not save a stock value that is not a whole number", async () => {
    renderPage();
    await findProductName("Eggs 10 pcs");
    const input = screen.getByLabelText("Stock of Eggs 10 pcs");

    await userEvent.clear(input);

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "Save stock of Eggs 10 pcs" })).toBeDisabled();
  });

  test("hides a product and shows the server error when saving fails", async () => {
    updateAdminProduct
      .mockResolvedValueOnce({ ...MILK, isActive: false })
      .mockRejectedValueOnce(new ApiError({ status: 404, code: "NOT_FOUND", message: "Product not found." }));
    renderPage();
    await findProductName("Whole Milk 1 L");

    await userEvent.click(screen.getByRole("button", { name: "Hide Whole Milk 1 L" }));

    expect(updateAdminProduct).toHaveBeenCalledWith(1, { isActive: false });
    expect(await screen.findByText("Whole Milk 1 L is now hidden from the shop.")).toBeInTheDocument();
    expect(within(rowOf("Whole Milk")).getByText("Hidden")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Show White Cheese" }));

    expect(await screen.findByText("Product not found.")).toBeInTheDocument();
    expect(within(rowOf("White Cheese")).getByText("Hidden")).toBeInTheDocument();
  });

  test("shows an empty message and clears the filters", async () => {
    listAdminProducts.mockResolvedValue(envelope([]));
    renderPage("/admin/products?stock=out");

    expect(await screen.findByText("No products match these filters.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(screen.getByTestId("location")).toBeEmptyDOMElement();
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });

  test("shows the load error and retries", async () => {
    listAdminProducts.mockRejectedValueOnce(new ApiError({ status: 0, code: "NETWORK_ERROR", message: "Could not reach the server." }));
    renderPage();

    expect(await screen.findByText("Could not reach the server.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await findProductName("Whole Milk 1 L")).toBeInTheDocument();
  });

  test("offers the first page when the page in the URL no longer exists", async () => {
    listAdminProducts.mockResolvedValueOnce({ data: [], meta: { page: 2, limit: 20, total: 3, totalPages: 1 } });
    renderPage("/admin/products?page=2");

    await userEvent.click(await screen.findByRole("button", { name: "Go to the first page" }));

    expect(await findProductName("Whole Milk 1 L")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toBeEmptyDOMElement();
  });
});

describe("LowStockPage", () => {
  test("always asks for low stock and hides the stock filter", async () => {
    listAdminProducts.mockResolvedValue(envelope([CHEESE, EGGS]));
    renderPage("/admin/low-stock?stock=out&active=true");

    expect(await findProductName("White Cheese")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Low stock" })).toBeInTheDocument();
    expect(listAdminProducts).toHaveBeenCalledWith(
      expect.objectContaining({ stock: "low", active: "true" }),
      expect.anything(),
    );
    expect(screen.queryByLabelText("Stock")).not.toBeInTheDocument();
  });

  test("restocks a product and keeps its row", async () => {
    listAdminProducts.mockResolvedValue(envelope([EGGS]));
    updateAdminProduct.mockResolvedValue({ ...EGGS, stock: 40, stockStatus: "in_stock" });
    renderPage("/admin/low-stock");
    await findProductName("Eggs 10 pcs");
    const input = screen.getByLabelText("Stock of Eggs 10 pcs");

    await userEvent.clear(input);
    await userEvent.type(input, "40");
    await userEvent.click(screen.getByRole("button", { name: "Save stock of Eggs 10 pcs" }));

    expect(updateAdminProduct).toHaveBeenCalledWith(2, { stock: 40 });
    expect(await screen.findByText("Stock of Eggs 10 pcs is now 40.")).toBeInTheDocument();
    expect(input).toHaveValue(40);
  });

  test("says when there is nothing to restock", async () => {
    listAdminProducts.mockResolvedValue(envelope([]));
    renderPage("/admin/low-stock");

    expect(await screen.findByText(/nothing to restock/i)).toBeInTheDocument();
  });
});
