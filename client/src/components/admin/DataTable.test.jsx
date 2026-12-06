import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import DataTable from "./DataTable.jsx";
import Toolbar from "./Toolbar.jsx";

const COLUMNS = [
  { key: "name", header: "Name", isSortable: true },
  { key: "stock", header: "Stock", align: "end", isSortable: true },
  { key: "actions", header: "Actions", render: (row) => <button type="button">Edit {row.name}</button> },
];

const ROWS = [
  { id: 1, name: "Milk", stock: 12 },
  { id: 2, name: "Bread", stock: 0 },
];

function renderTable(props = {}) {
  return render(<DataTable caption="Products" columns={COLUMNS} rows={ROWS} {...props} />);
}

describe("DataTable", () => {
  test("renders a captioned table with headers, values and custom cells", () => {
    renderTable();

    const table = screen.getByRole("table", { name: "Products" });
    const headers = within(table).getAllByRole("columnheader").map((cell) => cell.textContent);
    expect(headers[2]).toBe("Actions");
    expect(within(table).getByRole("cell", { name: "Milk" })).toBeInTheDocument();
    expect(within(table).getByRole("cell", { name: "12" })).toHaveClass("data-table__cell--end");
    expect(within(table).getByRole("button", { name: "Edit Bread" })).toBeInTheDocument();
  });

  test("is a focusable scroll region named by the caption", () => {
    renderTable();

    const region = screen.getByRole("region", { name: "Products" });
    expect(region).toHaveAttribute("tabindex", "0");
  });

  test("shows skeleton rows while loading instead of data", () => {
    const { container } = renderTable({ isLoading: true, loadingRowCount: 3 });

    expect(screen.getByRole("table")).toHaveAttribute("aria-busy", "true");
    expect(container.querySelectorAll("tbody tr")).toHaveLength(3);
    expect(screen.queryByText("Milk")).not.toBeInTheDocument();
  });

  test("shows the empty message in one full-width row", () => {
    renderTable({ rows: [], emptyMessage: "No products match your filters." });

    const cell = screen.getByRole("cell", { name: "No products match your filters." });
    expect(cell).toHaveAttribute("colspan", "3");
  });

  test("marks the sorted column and asks for the next sort order", async () => {
    const handleSortChange = vi.fn();
    renderTable({ sort: { key: "name", direction: "asc" }, onSortChange: handleSortChange });

    const nameHeader = screen.getByRole("columnheader", { name: /name/i });
    const stockHeader = screen.getByRole("columnheader", { name: /stock/i });
    expect(nameHeader).toHaveAttribute("aria-sort", "ascending");
    expect(stockHeader).toHaveAttribute("aria-sort", "none");
    expect(screen.getByRole("columnheader", { name: "Actions" })).not.toHaveAttribute("aria-sort");

    await userEvent.click(within(nameHeader).getByRole("button"));
    await userEvent.click(within(stockHeader).getByRole("button"));

    expect(handleSortChange.mock.calls).toEqual([
      [{ key: "name", direction: "desc" }],
      [{ key: "stock", direction: "asc" }],
    ]);
  });

  test("shows plain headers when sorting is not wired", () => {
    renderTable();

    expect(screen.queryAllByRole("button", { name: /name|stock/i })).toHaveLength(0);
  });
});

describe("Toolbar", () => {
  test("renders filters and actions in their own groups", () => {
    const { container } = render(
      <Toolbar actions={<button type="button">New product</button>}>
        <label>
          Search <input />
        </label>
      </Toolbar>,
    );

    expect(container.querySelector(".toolbar__filters")).toContainElement(screen.getByLabelText("Search"));
    expect(container.querySelector(".toolbar__actions")).toContainElement(
      screen.getByRole("button", { name: "New product" }),
    );
  });
});
