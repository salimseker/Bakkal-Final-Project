import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { listAdminOrders } from "../../api/admin/orders.js";
import { getStatsSummary } from "../../api/admin/stats.js";
import { ApiError } from "../../api/http.js";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import DashboardPage from "./DashboardPage.jsx";

vi.mock("../../api/admin/stats.js", () => ({ getStatsSummary: vi.fn() }));
vi.mock("../../api/admin/orders.js", () => ({ listAdminOrders: vi.fn() }));

const SUMMARY = { todayRevenue: 482050, todayOrders: 37, waitingOrders: 3, lowStockProducts: 2 };
const ORDER = {
  id: 1042,
  status: "received",
  itemCount: 5,
  total: 29126,
  createdAt: "2026-12-14T06:41:00.000Z",
  customer: { id: 3, name: "Ayşe Yılmaz" },
};

function serverError(message) {
  return new ApiError({ status: 500, code: "INTERNAL_ERROR", message });
}

beforeEach(() => {
  vi.resetAllMocks();
  getStatsSummary.mockResolvedValue({ data: SUMMARY });
  listAdminOrders.mockResolvedValue({ data: [ORDER], meta: { page: 1, limit: 5, total: 1, totalPages: 1 } });
});

describe("DashboardPage", () => {
  test("shows today's numbers as cards that link to the lists", async () => {
    renderWithProviders(<DashboardPage />, { route: "/admin" });

    const cards = await screen.findByRole("list", { name: "Today at a glance" });
    expect(within(cards).getAllByRole("link")).toHaveLength(4);
    expect(within(cards).getByRole("link", { name: /Today's revenue\s*₺4\.820,50/ })).toHaveAttribute(
      "href",
      "/admin/orders",
    );
    expect(within(cards).getByRole("link", { name: /Low-stock products\s*2\s*Needs restocking/ })).toHaveAttribute(
      "href",
      "/admin/low-stock",
    );
  });

  test("lists the five newest orders without status buttons", async () => {
    renderWithProviders(<DashboardPage />, { route: "/admin" });

    expect(await screen.findByRole("link", { name: "Order 1042 details" })).toBeInTheDocument();
    expect(listAdminOrders).toHaveBeenCalledWith({ page: 1, limit: 5 }, expect.anything());
    expect(screen.queryByRole("button", { name: /^Move to/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View all orders" })).toHaveAttribute("href", "/admin/orders");
  });

  test("shows each error on its own part with Retry", async () => {
    getStatsSummary.mockRejectedValueOnce(serverError("Stats are down."));
    listAdminOrders.mockRejectedValueOnce(serverError("Orders are down."));
    renderWithProviders(<DashboardPage />, { route: "/admin" });

    expect(await screen.findByText("Stats are down.")).toBeInTheDocument();
    expect(await screen.findByText("Orders are down.")).toBeInTheDocument();

    const [statsRetry] = screen.getAllByRole("button", { name: "Retry" });
    await userEvent.click(statsRetry);
    expect(await screen.findByRole("list", { name: "Today at a glance" })).toBeInTheDocument();
  });

  test("explains an empty order list", async () => {
    listAdminOrders.mockResolvedValue({ data: [], meta: { page: 1, limit: 5, total: 0, totalPages: 0 } });
    renderWithProviders(<DashboardPage />, { route: "/admin" });

    expect(await screen.findByText(/No orders yet/)).toBeInTheDocument();
  });
});
