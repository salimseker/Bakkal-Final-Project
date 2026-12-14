import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import OrdersPage from "./OrdersPage.jsx";

const CUSTOMER = { id: 3, name: "Ayşe", role: "customer" };

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function summary(id, overrides = {}) {
  return { id, status: "received", itemCount: 3, total: 29126, createdAt: "2026-12-13T11:05:00.000Z", ...overrides };
}

function mockOrders(answer) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => answer(new URL(url, "http://x")));
}

function renderOrders(route = "/orders") {
  return renderWithProviders(<OrdersPage />, { route, auth: createAuth({ user: CUSTOMER }) });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("OrdersPage", () => {
  test("lists the active orders with date, item count, total and status", async () => {
    const fetchMock = mockOrders(() =>
      json({
        data: [summary(1042, { status: "on_the_way" }), summary(1041, { itemCount: 1, total: 15990 })],
        meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
      }),
    );
    renderOrders();

    const first = await screen.findByRole("article", { name: "Order #1042" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/orders?status=active&limit=10");
    expect(within(first).getByRole("link", { name: "Order #1042" })).toHaveAttribute("href", "/orders/1042");
    expect(within(first).getByText("On the way")).toBeInTheDocument();
    expect(within(first).getByText(/3 items/)).toBeInTheDocument();
    expect(within(first).getByText("₺291,26")).toBeInTheDocument();
    expect(within(first).getByText(/13 Dec 2026/)).toBeInTheDocument();
    expect(within(screen.getByRole("article", { name: "Order #1041" })).getByText(/1 item$/)).toBeInTheDocument();
    expect(screen.getByText("2 orders")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Active" })).toHaveAttribute("aria-current", "page");
  });

  test("the Past tab asks for past orders and shows its empty state", async () => {
    const fetchMock = mockOrders(() => json({ data: [], meta: { page: 1, limit: 10, total: 0, totalPages: 0 } }));
    renderOrders("/orders?status=past");

    expect(await screen.findByText("No past orders yet")).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/orders?status=past&limit=10");
    expect(screen.getByRole("link", { name: "Past" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Start shopping" })).toHaveAttribute("href", "/products");
  });

  test("pages through the orders", async () => {
    const fetchMock = mockOrders((url) => {
      const page = Number(url.searchParams.get("page") ?? 1);
      return json({
        data: [summary(page === 1 ? 20 : 10)],
        meta: { page, limit: 10, total: 11, totalPages: 2 },
      });
    });
    renderOrders();

    await screen.findByRole("article", { name: "Order #20" });
    await userEvent.click(screen.getByRole("button", { name: /next/i }));

    expect(await screen.findByRole("article", { name: "Order #10" })).toBeInTheDocument();
    expect(fetchMock.mock.calls.at(-1)[0]).toBe("/api/orders?status=active&page=2&limit=10");
  });

  test("shows an error with Retry", async () => {
    let attempt = 0;
    mockOrders(() => {
      attempt += 1;
      return attempt === 1
        ? json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong." } }, 500)
        : json({ data: [summary(5)], meta: { page: 1, limit: 10, total: 1, totalPages: 1 } });
    });
    renderOrders();

    expect(await screen.findByText("Could not load your orders")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("article", { name: "Order #5" })).toBeInTheDocument();
  });
});
