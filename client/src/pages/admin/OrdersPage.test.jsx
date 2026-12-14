import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { changeOrderStatus, listAdminOrders } from "../../api/admin/orders.js";
import { ApiError } from "../../api/http.js";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import OrdersPage from "./OrdersPage.jsx";

vi.mock("../../api/admin/orders.js", () => ({ listAdminOrders: vi.fn(), changeOrderStatus: vi.fn() }));

const ORDER = {
  id: 1042,
  status: "received",
  itemCount: 5,
  total: 29126,
  createdAt: "2026-12-14T06:41:00.000Z",
  customer: { id: 3, name: "Ayşe Yılmaz" },
};
const COUNTS = { received: 3, preparing: 1, on_the_way: 2, delivered: 40, cancelled: 2 };

function respondWith(rows, meta = {}) {
  listAdminOrders.mockResolvedValue({
    data: rows,
    meta: { page: 1, limit: 20, total: rows.length, totalPages: 1, statusCounts: COUNTS, ...meta },
  });
}

function lastQuery() {
  return listAdminOrders.mock.calls.at(-1)[0];
}

beforeEach(() => {
  vi.resetAllMocks();
  respondWith([ORDER]);
});

describe("OrdersPage", () => {
  test("lists orders with customer, items, total, status and a link to the detail", async () => {
    renderWithProviders(<OrdersPage />, { route: "/admin/orders" });

    const link = await screen.findByRole("link", { name: "Order 1042 details" });
    expect(link).toHaveAttribute("href", "/admin/orders/1042");
    const row = link.closest("tr");
    expect(within(row).getByText("Ayşe Yılmaz")).toBeInTheDocument();
    expect(within(row).getByText("5 items")).toBeInTheDocument();
    expect(within(row).getByText("₺291,26")).toBeInTheDocument();
    expect(within(row).getByText("Received")).toBeInTheDocument();
    expect(screen.getByText("Showing 1–1 of 1 orders")).toBeInTheDocument();
  });

  test("shows the counts on the status buttons and filters by status", async () => {
    renderWithProviders(<OrdersPage />, { route: "/admin/orders" });
    const group = screen.getByRole("group", { name: "Show orders by status" });

    expect(await within(group).findByRole("button", { name: "All, 48 orders" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(within(group).getByRole("button", { name: "On the way, 2 orders" }));

    expect(lastQuery()).toMatchObject({ status: "on_the_way", page: 1 });
    expect(within(group).getByRole("button", { name: "On the way, 2 orders" })).toHaveAttribute("aria-pressed", "true");
  });

  test("finds an order by number, with or without #", async () => {
    renderWithProviders(<OrdersPage />, { route: "/admin/orders?page=2" });
    await screen.findByText("Ayşe Yılmaz");

    await userEvent.type(screen.getByLabelText("Order number"), "#1042{Enter}");

    expect(lastQuery()).toMatchObject({ q: "1042", page: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Show all orders" }));
    expect(lastQuery()).toMatchObject({ q: "" });
    expect(screen.getByLabelText("Order number")).toHaveValue("");
  });

  test("explains a search that is not an order number", async () => {
    renderWithProviders(<OrdersPage />, { route: "/admin/orders" });
    await screen.findByText("Ayşe Yılmaz");

    await userEvent.type(screen.getByLabelText("Order number"), "milk");
    await userEvent.click(screen.getByRole("button", { name: "Find" }));

    expect(screen.getByText("Enter an order number, like 1042.")).toBeInTheDocument();
    expect(listAdminOrders).toHaveBeenCalledTimes(1);
  });

  test.each([
    ["/admin/orders?q=99", "No order with number 99."],
    ["/admin/orders?status=cancelled", "No orders in this status."],
    ["/admin/orders", "No orders yet. They appear here as soon as customers check out."],
  ])("explains an empty list at %s", async (route, message) => {
    respondWith([]);
    renderWithProviders(<OrdersPage />, { route });

    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  test("passes the page from the URL and changes it", async () => {
    respondWith([ORDER], { page: 1, totalPages: 3, total: 41 });
    renderWithProviders(<OrdersPage />, { route: "/admin/orders?status=delivered" });
    await screen.findByText("Ayşe Yılmaz");

    await userEvent.click(screen.getByRole("button", { name: /next/i }));

    expect(lastQuery()).toMatchObject({ status: "delivered", page: 2 });
  });

  test("shows the load error and retries", async () => {
    listAdminOrders.mockRejectedValueOnce(
      new ApiError({ status: 500, code: "INTERNAL_ERROR", message: "Server problem." }),
    );
    renderWithProviders(<OrdersPage />, { route: "/admin/orders" });

    expect(await screen.findByText("Server problem.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Ayşe Yılmaz")).toBeInTheDocument();
  });
});

describe("OrdersPage: next step", () => {
  test("moves an order to the next status and refreshes the list", async () => {
    changeOrderStatus.mockResolvedValue({ ...ORDER, status: "preparing" });
    renderWithProviders(<OrdersPage />, { route: "/admin/orders" });

    await userEvent.click(await screen.findByRole("button", { name: "Move to Preparing: order 1042" }));

    expect(changeOrderStatus).toHaveBeenCalledWith(1042, "preparing");
    expect(await screen.findByText("Order #1042 is now preparing.")).toBeInTheDocument();
    await waitFor(() => expect(listAdminOrders).toHaveBeenCalledTimes(2));
  });

  test("offers no next step for delivered orders", async () => {
    respondWith([{ ...ORDER, status: "delivered" }]);
    renderWithProviders(<OrdersPage />, { route: "/admin/orders" });

    await screen.findByText("Ayşe Yılmaz");
    expect(screen.queryByRole("button", { name: /^Move to/ })).not.toBeInTheDocument();
  });

  test("explains a change someone else made first and refreshes", async () => {
    changeOrderStatus.mockRejectedValue(
      new ApiError({ status: 409, code: "INVALID_STATUS_CHANGE", message: "Cannot change." }),
    );
    renderWithProviders(<OrdersPage />, { route: "/admin/orders" });

    await userEvent.click(await screen.findByRole("button", { name: "Move to Preparing: order 1042" }));

    expect(await screen.findByText(/Order #1042 was already changed by someone else/)).toBeInTheDocument();
    await waitFor(() => expect(listAdminOrders).toHaveBeenCalledTimes(2));
  });
});
