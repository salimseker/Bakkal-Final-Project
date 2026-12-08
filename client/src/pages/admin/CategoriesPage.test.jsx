import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { createCategory, deleteCategory, updateCategory } from "../../api/admin/categories.js";
import { listCategories } from "../../api/catalog.js";
import { ApiError } from "../../api/http.js";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import CategoriesPage from "./CategoriesPage.jsx";

vi.mock("../../api/admin/categories.js", () => ({
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
}));
vi.mock("../../api/catalog.js", () => ({ listCategories: vi.fn() }));

const DAIRY = { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs", icon: "🥛", productCount: 9 };
const EMPTY = { id: 3, name: "Frozen", slug: "frozen", icon: null, productCount: 0 };

function conflict(code, message) {
  return new ApiError({ status: 409, code, message });
}

async function renderPage() {
  renderWithProviders(<CategoriesPage />);
  await screen.findByRole("button", { name: "Edit Dairy & Eggs" });
}

beforeEach(() => {
  vi.resetAllMocks();
  listCategories.mockResolvedValue({ data: [DAIRY, EMPTY] });
});

describe("CategoriesPage", () => {
  test("lists categories with a link to their products", async () => {
    await renderPage();

    expect(screen.getByRole("link", { name: "9 visible products in Dairy & Eggs" })).toHaveAttribute(
      "href",
      "/admin/products?category=2",
    );
    expect(screen.getByText("Frozen")).toBeInTheDocument();
  });

  test("creates a category and refreshes the list", async () => {
    createCategory.mockResolvedValue({ id: 4, name: "Pet food" });
    await renderPage();

    await userEvent.click(screen.getByRole("button", { name: "New category" }));
    const dialog = screen.getByRole("dialog", { name: "New category" });
    expect(within(dialog).getByLabelText(/name/i)).toHaveFocus();
    await userEvent.type(within(dialog).getByLabelText(/name/i), " Pet food ");
    await userEvent.click(screen.getByRole("button", { name: "Create category" }));

    expect(createCategory).toHaveBeenCalledWith({ name: "Pet food", icon: null });
    expect(await screen.findByText("Pet food was created.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(listCategories).toHaveBeenCalledTimes(2));
  });

  test("does not send a name that is too short", async () => {
    await renderPage();
    await userEvent.click(screen.getByRole("button", { name: "New category" }));

    await userEvent.type(screen.getByLabelText(/name/i), "a");
    await userEvent.click(screen.getByRole("button", { name: "Create category" }));

    expect(screen.getByText("Name must be 2–40 characters.")).toBeInTheDocument();
    expect(createCategory).not.toHaveBeenCalled();
  });

  test("keeps the icon when a category is renamed", async () => {
    updateCategory.mockResolvedValue({ ...DAIRY, name: "Dairy" });
    await renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Edit Dairy & Eggs" }));
    const nameInput = screen.getByLabelText(/name/i);
    expect(nameInput).toHaveValue("Dairy & Eggs");

    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "Dairy");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(updateCategory).toHaveBeenCalledWith(2, { name: "Dairy", icon: "🥛" });
    expect(await screen.findByText("Dairy was saved.")).toBeInTheDocument();
  });

  test("shows a used name under the field and keeps the dialog open", async () => {
    createCategory.mockRejectedValue(conflict("CATEGORY_EXISTS", "A category with this name already exists."));
    await renderPage();
    await userEvent.click(screen.getByRole("button", { name: "New category" }));

    await userEvent.type(screen.getByLabelText(/name/i), "Frozen");
    await userEvent.click(screen.getByRole("button", { name: "Create category" }));

    expect(await screen.findByText("A category with this name already exists.")).toBeInTheDocument();
    expect(screen.getByLabelText(/name/i)).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  test("shows other save errors on top of the form", async () => {
    createCategory.mockRejectedValue(new ApiError({ status: 0, code: "NETWORK_ERROR", message: "Could not reach the server." }));
    await renderPage();
    await userEvent.click(screen.getByRole("button", { name: "New category" }));

    await userEvent.type(screen.getByLabelText(/name/i), "Pet food");
    await userEvent.click(screen.getByRole("button", { name: "Create category" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Could not reach the server.");
  });

  test("deletes a category only after the confirmation", async () => {
    deleteCategory.mockResolvedValue();
    await renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Delete Frozen" }));
    expect(deleteCategory).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Delete category" }));

    expect(deleteCategory).toHaveBeenCalledWith(3);
    expect(await screen.findByText("Frozen was deleted.")).toBeInTheDocument();
    await waitFor(() => expect(listCategories).toHaveBeenCalledTimes(2));
  });

  test("explains why a category with products cannot be deleted", async () => {
    deleteCategory.mockRejectedValue(conflict("CATEGORY_NOT_EMPTY", "This category still has products."));
    await renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Delete Dairy & Eggs" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete category" }));

    expect(await screen.findByText(/Dairy & Eggs still has products \(hidden ones count too\)/)).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  test("shows the load error and retries", async () => {
    listCategories.mockRejectedValueOnce(new ApiError({ status: 500, code: "INTERNAL_ERROR", message: "Server problem." }));
    renderWithProviders(<CategoriesPage />);

    expect(await screen.findByText("Server problem.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Frozen")).toBeInTheDocument();
  });
});
