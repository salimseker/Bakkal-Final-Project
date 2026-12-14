import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { listAdminOrders } from "../../api/admin/orders.js";
import { getRevenue, getStatsSummary, getTopProducts } from "../../api/admin/stats.js";
import { ApiError } from "../../api/http.js";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import DashboardPage from "./DashboardPage.jsx";

vi.mock("../../api/admin/stats.js", () => ({ getStatsSummary: vi.fn(), getRevenue: vi.fn(), getTopProducts: vi.fn() }));
// The chart drawings need a real browser; the page tests check what is around them.
vi.mock("../../components/admin/RevenueChart.jsx", () => ({
  default: ({ days }) => <p>Revenue chart with {days.length} days</p>,
}));
vi.mock("../../components/admin/TopProductsChart.jsx", () => ({
  default: ({ products }) => <p>Top products chart with {products.length} products</p>,
}));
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

const REVENUE = [
  { date: "2026-12-13", revenue: 0, orders: 0 },
  { date: "2026-12-14", revenue: 154370, orders: 4 },
];

function serverError(message) {
  return new ApiError({ status: 500, code: "INTERNAL_ERROR", message });
}

beforeEach(() => {
  vi.resetAllMocks();
  getStatsSummary.mockResolvedValue({ data: SUMMARY });
  getRevenue.mockResolvedValue({ data: REVENUE });
  getTopProducts.mockResolvedValue({ data: [{ productId: 4, name: "Chocolate Wafer", unitsSold: 13 }] });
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

  test("draws the revenue and top products charts for the last 7 days", async () => {
    renderWithProviders(<DashboardPage />, { route: "/admin" });

    expect(await screen.findByText("Revenue chart with 2 days")).toBeInTheDocument();
    expect(await screen.findByText("Top products chart with 1 products")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Revenue, last 7 days" })).toBeInTheDocument();
    expect(getRevenue).toHaveBeenCalledWith({ days: 7 }, expect.anything());
    expect(getTopProducts).toHaveBeenCalledWith({ days: 7, limit: 5 }, expect.anything());
  });

  test("says so when nothing was sold in the last 7 days", async () => {
    getRevenue.mockResolvedValue({ data: REVENUE.map((day) => ({ ...day, revenue: 0, orders: 0 })) });
    getTopProducts.mockResolvedValue({ data: [] });
    renderWithProviders(<DashboardPage />, { route: "/admin" });

    expect(await screen.findByText("No sales in the last 7 days yet.")).toBeInTheDocument();
    expect(await screen.findByText("No products sold in the last 7 days yet.")).toBeInTheDocument();
  });

  test("shows a chart error with Retry inside its own card", async () => {
    getRevenue.mockRejectedValueOnce(serverError("Revenue is down."));
    renderWithProviders(<DashboardPage />, { route: "/admin" });

    const card = (await screen.findByText("Revenue is down.")).closest("section");
    expect(within(card).getByRole("heading", { name: "Revenue, last 7 days" })).toBeInTheDocument();
    await userEvent.click(within(card).getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Revenue chart with 2 days")).toBeInTheDocument();
  });
});
