import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import RevenueChart from "./RevenueChart.jsx";
import TopProductsChart from "./TopProductsChart.jsx";

// jsdom has no ResizeObserver, which Recharts' ResponsiveContainer needs.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", ResizeObserverStub);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("RevenueChart", () => {
  test("gives screen readers a summary and a table of every day", () => {
    render(
      <RevenueChart
        days={[
          { date: "2026-12-13", revenue: 323820, orders: 3 },
          { date: "2026-12-14", revenue: 154370, orders: 4 },
        ]}
      />,
    );

    expect(screen.getByText(/₺4\.781,90 from 7 orders in the last 2 days/).tagName).toBe("FIGCAPTION");
    const table = screen.getByRole("table", { name: "Revenue per day" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(within(rows[2]).getByRole("rowheader")).toHaveTextContent("Monday 14 December");
    expect(rows[2]).toHaveTextContent("₺1.543,70");
  });
});

describe("TopProductsChart", () => {
  test("gives screen readers a summary and a ranked list", () => {
    render(
      <TopProductsChart
        products={[
          { productId: 4, name: "Chocolate Wafer", unitsSold: 13 },
          { productId: 9, name: "Lavash 10 pcs", unitsSold: 12 },
        ]}
      />,
    );

    expect(screen.getByText("Best seller: Chocolate Wafer with 13 units sold.").tagName).toBe("FIGCAPTION");
    const items = within(screen.getByRole("list", { name: "Best-selling products" })).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Chocolate Wafer: 13 units sold",
      "Lavash 10 pcs: 12 units sold",
    ]);
  });
});
