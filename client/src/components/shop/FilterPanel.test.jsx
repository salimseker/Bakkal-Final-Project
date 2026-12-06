import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { EMPTY_FILTERS } from "../../utils/productFilters.js";
import FilterPanel from "./FilterPanel.jsx";

const CATEGORIES = [
  { id: 1, name: "Bakery", slug: "bakery", icon: "🍞", productCount: 4 },
  { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs", icon: "🥛", productCount: 9 },
];

function renderPanel(filters = EMPTY_FILTERS) {
  const onChange = vi.fn();
  const onClear = vi.fn();
  render(<FilterPanel filters={filters} categories={CATEGORIES} onChange={onChange} onClear={onClear} />);
  return { onChange, onClear };
}

describe("FilterPanel", () => {
  test("reports a category and the checkboxes", async () => {
    const { onChange } = renderPanel();

    await userEvent.selectOptions(screen.getByLabelText("Category"), "dairy-eggs");
    expect(onChange).toHaveBeenLastCalledWith({ category: "dairy-eggs" });

    await userEvent.click(screen.getByRole("checkbox", { name: "On sale" }));
    expect(onChange).toHaveBeenLastCalledWith({ onSale: true });

    await userEvent.click(screen.getByRole("checkbox", { name: "In stock" }));
    expect(onChange).toHaveBeenLastCalledWith({ inStock: true });
  });

  test("applies the price range in lira", async () => {
    const { onChange } = renderPanel();

    await userEvent.type(screen.getByLabelText("Min"), "20");
    await userEvent.type(screen.getByLabelText("Max"), "42.5");
    await userEvent.click(screen.getByRole("button", { name: "Apply price" }));

    expect(onChange).toHaveBeenCalledWith({ minPrice: 20, maxPrice: 42.5 });
  });

  test("refuses a max price below the min price", async () => {
    const { onChange } = renderPanel();

    await userEvent.type(screen.getByLabelText("Min"), "50");
    await userEvent.type(screen.getByLabelText("Max"), "10");
    await userEvent.click(screen.getByRole("button", { name: "Apply price" }));

    expect(screen.getByText("Max price must be at least the min price.")).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  test("shows Clear filters only when something is filtered", async () => {
    renderPanel();
    expect(screen.queryByRole("button", { name: "Clear filters" })).not.toBeInTheDocument();
  });

  test("clears the filters", async () => {
    const { onClear } = renderPanel({ ...EMPTY_FILTERS, onSale: true });

    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  test("the phone toggle opens and closes the filters", async () => {
    renderPanel();
    const toggle = screen.getByRole("button", { name: "Show filters" });

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveTextContent("Hide filters");
  });
});
