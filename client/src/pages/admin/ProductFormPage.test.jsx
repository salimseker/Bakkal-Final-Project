import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { lookupBarcode } from "../../api/admin/barcode.js";
import {
  createAdminProduct,
  deleteAdminProduct,
  getAdminProduct,
  replaceAdminProduct,
  updateAdminProduct,
} from "../../api/admin/products.js";
import { listCategories } from "../../api/catalog.js";
import { ApiError } from "../../api/http.js";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import ProductFormPage from "./ProductFormPage.jsx";

vi.mock("../../api/admin/products.js", () => ({
  createAdminProduct: vi.fn(),
  replaceAdminProduct: vi.fn(),
  getAdminProduct: vi.fn(),
  deleteAdminProduct: vi.fn(),
  updateAdminProduct: vi.fn(),
}));
vi.mock("../../api/admin/barcode.js", () => ({ lookupBarcode: vi.fn() }));
vi.mock("../../api/catalog.js", () => ({ listCategories: vi.fn() }));

const DAIRY = { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs", icon: "🥛", productCount: 8 };
const MILK = {
  id: 17,
  name: "Whole Milk 1 L",
  brand: "Example Dairy",
  barcode: "8690000000017",
  description: "Fresh milk.",
  imageUrl: null,
  unit: "litre",
  price: 4990,
  discountPrice: 4250,
  effectivePrice: 4250,
  stock: 34,
  lowStockThreshold: 10,
  stockStatus: "in_stock",
  isActive: true,
  category: { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs" },
};

function renderPage(route) {
  return renderWithProviders(
    <Routes>
      <Route path="/admin/products" element={<h1>Product list</h1>} />
      <Route path="/admin/products/new" element={<ProductFormPage />} />
      <Route path="/admin/products/:id/edit" element={<ProductFormPage />} />
    </Routes>,
    { route },
  );
}

async function fillRequiredFields() {
  await userEvent.type(await screen.findByLabelText(/^name/i), "Ayran 1 L");
  await userEvent.selectOptions(screen.getByLabelText(/^category/i), "2");
  await userEvent.selectOptions(screen.getByLabelText(/^unit/i), "litre");
  await userEvent.type(screen.getByLabelText(/^price/i), "32,50");
  await userEvent.type(screen.getByLabelText(/^stock/i), "20");
}

beforeEach(() => {
  vi.resetAllMocks();
  listCategories.mockResolvedValue({ data: [DAIRY] });
});

describe("ProductFormPage: new product", () => {
  test("creates a product with prices in kuruş and goes back to the list", async () => {
    createAdminProduct.mockResolvedValue({ ...MILK, id: 30, name: "Ayran 1 L" });
    renderPage("/admin/products/new");

    expect(await screen.findByRole("heading", { name: "New product" })).toBeInTheDocument();
    await fillRequiredFields();
    await userEvent.click(screen.getByRole("button", { name: "Create product" }));

    expect(createAdminProduct).toHaveBeenCalledWith({
      name: "Ayran 1 L",
      categoryId: 2,
      unit: "litre",
      price: 3250,
      discountPrice: null,
      stock: 20,
      lowStockThreshold: 10,
      isActive: true,
      barcode: null,
      brand: null,
      description: null,
      imageUrl: null,
    });
    expect(await screen.findByRole("heading", { name: "Product list" })).toBeInTheDocument();
    expect(screen.getByText("Ayran 1 L was created.")).toBeInTheDocument();
  });

  test("shows the client errors and focuses the first wrong field", async () => {
    renderPage("/admin/products/new");
    await screen.findByLabelText(/^name/i);

    await userEvent.click(screen.getByRole("button", { name: "Create product" }));

    expect(screen.getByText("Please check the marked fields.")).toBeInTheDocument();
    expect(screen.getByText("Name must be 2–100 characters.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^name/i)).toHaveFocus();
    expect(createAdminProduct).not.toHaveBeenCalled();
  });

  test("puts a used barcode under the barcode field", async () => {
    createAdminProduct.mockRejectedValue(
      new ApiError({ status: 409, code: "BARCODE_TAKEN", message: "This barcode is already used by another product." }),
    );
    renderPage("/admin/products/new");
    await fillRequiredFields();
    await userEvent.type(screen.getByLabelText(/^barcode/i), "8690000000017");

    await userEvent.click(screen.getByRole("button", { name: "Create product" }));

    expect(await screen.findByText("This barcode is already used by another product.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^barcode/i)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText(/^barcode/i)).toHaveFocus();
  });

  test("shows server field errors under the matching fields", async () => {
    createAdminProduct.mockRejectedValue(
      new ApiError({
        status: 400,
        code: "VALIDATION_ERROR",
        message: "Some fields are invalid.",
        details: [{ field: "categoryId", message: "This category does not exist." }],
      }),
    );
    renderPage("/admin/products/new");
    await fillRequiredFields();

    await userEvent.click(screen.getByRole("button", { name: "Create product" }));

    expect(await screen.findByText("This category does not exist.")).toBeInTheDocument();
  });

  test("previews the image and reports one that does not load", async () => {
    renderPage("/admin/products/new");
    const urlInput = await screen.findByLabelText(/^image url/i);

    await userEvent.type(urlInput, "https://example.com/milk.png");
    const image = screen.getByRole("img", { name: "Preview of the product image" });
    fireEvent.error(image);

    expect(screen.getByText("The image could not be loaded from this URL.")).toBeInTheDocument();
  });
});

describe("ProductFormPage: edit product", () => {
  test("fills the form and saves the whole product", async () => {
    getAdminProduct.mockResolvedValue(MILK);
    replaceAdminProduct.mockResolvedValue({ ...MILK, stock: 50 });
    renderPage("/admin/products/17/edit");

    expect(await screen.findByRole("heading", { name: "Edit Whole Milk 1 L" })).toBeInTheDocument();
    expect(screen.getByLabelText(/^price/i)).toHaveValue("49.90");
    expect(screen.getByLabelText(/^discount price/i)).toHaveValue("42.50");
    const stockInput = screen.getByLabelText(/^stock/i);
    await userEvent.clear(stockInput);
    await userEvent.type(stockInput, "50");
    await userEvent.click(screen.getByRole("checkbox", { name: "Visible in the shop" }));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(replaceAdminProduct).toHaveBeenCalledWith(
      "17",
      expect.objectContaining({ price: 4990, discountPrice: 4250, stock: 50, isActive: false, categoryId: 2 }),
    );
    expect(await screen.findByText("Whole Milk 1 L was saved.")).toBeInTheDocument();
  });

  test("says when the product does not exist", async () => {
    getAdminProduct.mockRejectedValue(new ApiError({ status: 404, code: "NOT_FOUND", message: "Product not found." }));
    renderPage("/admin/products/999/edit");

    expect(await screen.findByText("Product not found")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to products" })).toHaveAttribute("href", "/admin/products");
  });

  test("shows a load error with Retry", async () => {
    getAdminProduct
      .mockRejectedValueOnce(new ApiError({ status: 0, code: "NETWORK_ERROR", message: "Could not reach the server." }))
      .mockResolvedValueOnce(MILK);
    renderPage("/admin/products/17/edit");

    expect(await screen.findByText("Could not reach the server.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("heading", { name: "Edit Whole Milk 1 L" })).toBeInTheDocument();
  });
});

describe("ProductFormPage: barcode lookup", () => {
  const LOOKUP = { barcode: "8690000000017", name: "Ayran", brand: "Sütaş", quantity: "1 L", imageUrl: null };

  test("fills the empty fields from the barcode", async () => {
    lookupBarcode.mockResolvedValue(LOOKUP);
    renderPage("/admin/products/new");
    await userEvent.type(await screen.findByLabelText(/^barcode/i), "8690000000017");

    await userEvent.click(screen.getByRole("button", { name: "Look up" }));

    expect(lookupBarcode).toHaveBeenCalledWith("8690000000017");
    expect(await screen.findByText("Found Ayran. Check the filled fields before saving.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^name/i)).toHaveValue("Ayran 1 L");
    expect(screen.getByLabelText(/^brand/i)).toHaveValue("Sütaş");
  });

  test("asks before replacing a typed name and can keep it", async () => {
    lookupBarcode.mockResolvedValue(LOOKUP);
    renderPage("/admin/products/new");
    await userEvent.type(await screen.findByLabelText(/^name/i), "My ayran");
    await userEvent.type(screen.getByLabelText(/^barcode/i), "8690000000017{Enter}");

    expect(await screen.findByRole("alertdialog", { name: "Replace what you typed?" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Keep mine" }));

    expect(screen.getByLabelText(/^name/i)).toHaveValue("My ayran");
    expect(screen.getByLabelText(/^brand/i)).toHaveValue("Sütaş");
    expect(createAdminProduct).not.toHaveBeenCalled();
  });

  test("replaces typed values after confirming", async () => {
    lookupBarcode.mockResolvedValue(LOOKUP);
    renderPage("/admin/products/new");
    await userEvent.type(await screen.findByLabelText(/^name/i), "My ayran");
    await userEvent.type(screen.getByLabelText(/^barcode/i), "8690000000017");
    await userEvent.click(screen.getByRole("button", { name: "Look up" }));

    await userEvent.click(await screen.findByRole("button", { name: "Replace" }));

    expect(screen.getByLabelText(/^name/i)).toHaveValue("Ayran 1 L");
  });

  test.each([
    ["BARCODE_NOT_FOUND", 404, /No product was found for this barcode\. Fill in the fields by hand\./],
    ["EXTERNAL_API_TIMEOUT", 504, /did not answer in time/],
    ["EXTERNAL_API_ERROR", 502, /not available right now/],
  ])("explains %s and leaves the form to the admin", async (code, status, message) => {
    lookupBarcode.mockRejectedValue(new ApiError({ status, code, message: "Server message." }));
    renderPage("/admin/products/new");
    await userEvent.type(await screen.findByLabelText(/^barcode/i), "8690000000017");

    await userEvent.click(screen.getByRole("button", { name: "Look up" }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText(/^name/i)).toHaveValue("");
  });

  test("does not ask the server for a code that is not 8 to 14 digits", async () => {
    renderPage("/admin/products/new");
    await userEvent.type(await screen.findByLabelText(/^barcode/i), "1234");

    await userEvent.click(screen.getByRole("button", { name: "Look up" }));

    expect(screen.getByText("Enter 8 to 14 digits first.")).toBeInTheDocument();
    expect(lookupBarcode).not.toHaveBeenCalled();
  });
});

describe("ProductFormPage: delete", () => {
  async function openDeleteDialog() {
    getAdminProduct.mockResolvedValue(MILK);
    renderPage("/admin/products/17/edit");
    await userEvent.click(await screen.findByRole("button", { name: "Delete product" }));
    return screen.getByRole("alertdialog", { name: "Delete Whole Milk 1 L?" });
  }

  test("deletes a product after the confirmation and goes back to the list", async () => {
    deleteAdminProduct.mockResolvedValue();
    const dialog = await openDeleteDialog();

    await userEvent.click(within(dialog).getByRole("button", { name: "Delete product" }));

    expect(deleteAdminProduct).toHaveBeenCalledWith(17);
    expect(await screen.findByRole("heading", { name: "Product list" })).toBeInTheDocument();
    expect(screen.getByText("Whole Milk 1 L was deleted.")).toBeInTheDocument();
  });

  test("offers to hide a product that appears in orders", async () => {
    deleteAdminProduct.mockRejectedValue(
      new ApiError({ status: 409, code: "PRODUCT_HAS_ORDERS", message: "This product appears in orders." }),
    );
    updateAdminProduct.mockResolvedValue({ ...MILK, isActive: false });
    const dialog = await openDeleteDialog();

    await userEvent.click(within(dialog).getByRole("button", { name: "Delete product" }));
    expect(await screen.findByText(/appears in orders, so it cannot be deleted/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Hide product" }));

    expect(updateAdminProduct).toHaveBeenCalledWith(17, { isActive: false });
    expect(await screen.findByText("Whole Milk 1 L is now hidden from the shop.")).toBeInTheDocument();
  });

  test("is not offered on the new product page", async () => {
    renderPage("/admin/products/new");
    await screen.findByLabelText(/^name/i);

    expect(screen.queryByRole("button", { name: "Delete product" })).not.toBeInTheDocument();
  });
});
