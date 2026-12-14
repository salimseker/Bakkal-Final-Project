import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useCartStore } from "../../store/cartStore.js";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import { orderAgainNotice, stockProblemsNotice } from "../../utils/cartPageNotice.js";
import CartPage from "../shop/CartPage.jsx";
import OrderDetailPage from "./OrderDetailPage.jsx";

const CUSTOMER = { id: 3, name: "Ayşe", role: "customer" };
const MILK_ITEM = { productId: 17, productName: "Whole Milk 1 L", unitPrice: 4250, quantity: 2, lineTotal: 8500 };
const TEA_ITEM = { productId: 9, productName: "Black Tea", unitPrice: 9900, quantity: 3, lineTotal: 29700 };
const GONE_ITEM = { productId: 50, productName: "Old Biscuits", unitPrice: 1500, quantity: 1, lineTotal: 1500 };

function makeOrder(overrides = {}) {
  return {
    id: 1042,
    status: "received",
    paymentMethod: "cash",
    address: { title: "Home", city: "İstanbul", district: "Kadıköy", fullAddress: "Moda Cad. No: 12 D: 4" },
    items: [MILK_ITEM, TEA_ITEM, GONE_ITEM],
    subtotal: 39700,
    discount: 0,
    deliveryFee: 2990,
    total: 42690,
    couponCode: null,
    note: null,
    history: [{ status: "received", changedAt: "2026-12-14T09:00:00.000Z" }],
    canCancel: true,
    createdAt: "2026-12-14T09:00:00.000Z",
    updatedAt: "2026-12-14T09:00:00.000Z",
    ...overrides,
  };
}

function product(id, name, price, stock) {
  return { id, name, imageUrl: null, price, discountPrice: null, effectivePrice: price, stock };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function CurrentLocation() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname}</p>;
}

function renderOrder() {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/orders/:id" element={<OrderDetailPage />} />
        <Route path="/cart" element={<CartPage />} />
      </Routes>
      <CurrentLocation />
    </>,
    { route: "/orders/1042", auth: createAuth({ user: CUSTOMER }) },
  );
}

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState({ items: [], couponCode: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("cancelling an order", () => {
  test("asks first, cancels and shows the cancelled order", async () => {
    let order = makeOrder();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
      if (url === "/api/orders/1042/cancel") {
        order = makeOrder({
          status: "cancelled",
          canCancel: false,
          history: [...order.history, { status: "cancelled", changedAt: "2026-12-14T09:05:00.000Z" }],
        });
        return json({ data: order });
      }
      if (options.method === "GET") return json({ data: order });
      throw new Error(`Unexpected ${url}`);
    });
    renderOrder();

    await userEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
    const dialog = screen.getByRole("alertdialog", { name: "Cancel order #1042?" });
    expect(within(dialog).getByRole("button", { name: "Keep my order" })).toHaveFocus();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel order" }));

    expect(fetchMock).toHaveBeenCalledWith("/api/orders/1042/cancel", expect.objectContaining({ method: "POST" }));
    expect(await screen.findByText("Order #1042 was cancelled.")).toBeInTheDocument();
    expect(await screen.findByText("Cancelled", { selector: ".badge" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel order" })).not.toBeInTheDocument();
  });

  test("no Cancel button when the server says the order cannot be cancelled", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ data: makeOrder({ status: "preparing", canCancel: false }) }));
    renderOrder();

    expect(await screen.findByRole("button", { name: "Order again" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel order" })).not.toBeInTheDocument();
  });

  test("explains a 409 when the store already started preparing", async () => {
    let order = makeOrder();
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (url === "/api/orders/1042/cancel") {
        order = makeOrder({ status: "preparing", canCancel: false });
        return json({ error: { code: "INVALID_STATUS_CHANGE", message: "This order can no longer be cancelled." } }, 409);
      }
      return json({ data: order });
    });
    renderOrder();

    await userEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
    await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel order" }));

    expect(await screen.findByText(/the store has already started preparing it/)).toBeInTheDocument();
    expect(await screen.findByText("Preparing", { selector: ".badge" })).toBeInTheDocument();
  });
});

describe("order again", () => {
  test("adds what can still be bought at today's prices and explains the rest on the cart", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
      if (url === "/api/cart/validate") {
        const { items } = JSON.parse(options.body);
        const lines = items.map((item) => {
          if (item.productId === 17) {
            return { productId: 17, requestedQuantity: 2, quantity: 2, product: product(17, "Whole Milk 1 L", 4500, 30), issues: ["PRICE_CHANGED"] };
          }
          if (item.productId === 9) {
            return { productId: 9, requestedQuantity: 3, quantity: 1, product: product(9, "Black Tea", 9900, 1), issues: ["QUANTITY_REDUCED"] };
          }
          return { productId: 50, requestedQuantity: 1, quantity: 0, product: null, issues: ["UNAVAILABLE"] };
        });
        return json({ data: { items: lines, summary: {} } });
      }
      return json({ data: makeOrder({ status: "delivered", canCancel: false }) });
    });
    renderOrder();

    await userEvent.click(await screen.findByRole("button", { name: "Order again" }));

    const validateCall = fetchMock.mock.calls.find(([url]) => url === "/api/cart/validate");
    expect(JSON.parse(validateCall[1].body).items).toEqual([
      { productId: 17, quantity: 2, price: 4250 },
      { productId: 9, quantity: 3, price: 9900 },
      { productId: 50, quantity: 1, price: 1500 },
    ]);
    const notice = await screen.findByRole("region", { name: "Your order was added to the cart" });
    expect(screen.getByTestId("location")).toHaveTextContent("/cart");
    expect(notice).toHaveTextContent("2 products were added at today's prices. Please note:");
    expect(within(notice).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Whole Milk 1 L now costs ₺45,00 (it was ₺42,50 in this order).",
      "Only 1 of Black Tea left, so 1 were added instead of 3.",
      "Old Biscuits is no longer sold, so it was not added.",
    ]);
  });
});

describe("cart page notices", () => {
  test("stock problems after checkout", () => {
    expect(stockProblemsNotice([{ name: "Rice", requested: 3, available: 0 }]).items).toEqual([
      "Rice: you asked for 3, none are left.",
    ]);
  });

  test("order again when nothing can be added", () => {
    const notice = orderAgainNotice(
      [{ productId: 50, requestedQuantity: 1, quantity: 0, product: null, issues: ["UNAVAILABLE"] }],
      [GONE_ITEM],
      0,
    );
    expect(notice.title).toBe("Nothing could be added to the cart");
    expect(notice.items).toEqual(["Old Biscuits is no longer sold, so it was not added."]);
  });
});
