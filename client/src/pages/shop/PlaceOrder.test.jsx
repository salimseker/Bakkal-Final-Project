import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useCartStore } from "../../store/cartStore.js";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import CartPage from "./CartPage.jsx";
import CheckoutPage from "./CheckoutPage.jsx";

const CUSTOMER = { id: 3, name: "Ayşe", role: "customer" };
const HOME = { id: 5, title: "Home", city: "İstanbul", district: "Kadıköy", fullAddress: "Moda Cad. No: 12 D: 4", isDefault: true };
const MILK = { productId: 17, name: "Whole Milk 1 L", price: 4250, imageUrl: null, quantity: 2, stock: 30 };
const RICE = { productId: 30, name: "Rice 1 kg", price: 7900, imageUrl: null, quantity: 2, stock: 30 };

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function apiError(status, code, message, details) {
  return json({ error: { code, message, details } }, status);
}

/** The cart check finds nothing to change: every line comes back as sent. */
function echoLines({ items }) {
  const byId = new Map([MILK, RICE].map((line) => [line.productId, line]));
  return items.map(({ productId, quantity, price }) => {
    const line = byId.get(productId);
    const product = { id: productId, name: line.name, imageUrl: null, price, effectivePrice: price, stock: line.stock };
    return { productId, requestedQuantity: quantity, quantity, product, issues: [] };
  });
}

/** Answers addresses, coupons and cart checks; `onOrder` answers POST /api/orders. */
function mockServer(onOrder) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
    if (url === "/api/addresses") return json({ data: [HOME] });
    if (url === "/api/coupons/validate") {
      return json({ data: { code: "WELCOME10", type: "percent", value: 10, discount: 0 } });
    }
    if (url === "/api/cart/validate") return json({ data: { items: echoLines(JSON.parse(options.body)), summary: {} } });
    if (url === "/api/orders") return onOrder(JSON.parse(options.body));
    throw new Error(`Unexpected request ${options.method} ${url}`);
  });
}

function CurrentLocation() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname}</p>;
}

function renderCheckout() {
  return renderWithProviders(
    <>
      <Routes>
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="*" element={null} />
      </Routes>
      <CurrentLocation />
    </>,
    { route: "/checkout", auth: createAuth({ user: CUSTOMER }) },
  );
}

function ordersCalls(fetchMock) {
  return fetchMock.mock.calls.filter(([url]) => url === "/api/orders");
}

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState({ items: [MILK, RICE], couponCode: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("placing an order", () => {
  test("sends only ids and quantities, empties the cart and opens the order", async () => {
    useCartStore.setState({ couponCode: "WELCOME10" });
    const fetchMock = mockServer(() => json({ data: { id: 1042, status: "received" } }, 201));
    renderCheckout();

    await screen.findByRole("radio", { name: /Home/ });
    await screen.findByText("Coupon WELCOME10");
    await userEvent.click(screen.getByRole("radio", { name: /Card at the door/ }));
    await userEvent.type(screen.getByLabelText("Note (optional)"), "  Ring twice  ");
    await userEvent.click(screen.getByRole("button", { name: "Place order" }));

    expect(JSON.parse(ordersCalls(fetchMock)[0][1].body)).toEqual({
      items: [
        { productId: 17, quantity: 2 },
        { productId: 30, quantity: 2 },
      ],
      addressId: 5,
      paymentMethod: "card",
      couponCode: "WELCOME10",
      note: "Ring twice",
    });
    expect(await screen.findByText("Thank you! Your order #1042 was placed.")).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/orders/1042");
    expect(useCartStore.getState().items).toEqual([]);
    expect(useCartStore.getState().couponCode).toBeNull();
  });

  test("a second click while the order is sent does nothing", async () => {
    let answer;
    const fetchMock = mockServer(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    renderCheckout();
    await screen.findByRole("radio", { name: /Home/ });

    const button = screen.getByRole("button", { name: "Place order" });
    await userEvent.click(button);
    await userEvent.click(button);
    expect(ordersCalls(fetchMock)).toHaveLength(1);
    expect(button).toBeDisabled();

    answer(json({ data: { id: 7 } }, 201));
    expect(await screen.findByTestId("location")).toHaveTextContent("/orders/7");
  });

  test("409 OUT_OF_STOCK goes back to the cart and lists the products", async () => {
    mockServer(() =>
      apiError(409, "OUT_OF_STOCK", "Some items are out of stock.", [
        { productId: 17, name: "Whole Milk 1 L", requested: 2, available: 1 },
        { productId: 30, name: "Rice 1 kg", requested: 2, available: 0 },
      ]),
    );
    renderCheckout();
    await screen.findByRole("radio", { name: /Home/ });
    await userEvent.click(screen.getByRole("button", { name: "Place order" }));

    const notice = await screen.findByRole("region", { name: "We could not place your order" });
    expect(screen.getByTestId("location")).toHaveTextContent("/cart");
    expect(within(notice).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "Whole Milk 1 L: you asked for 2, only 1 left.",
      "Rice 1 kg: you asked for 2, none are left.",
    ]);
    expect(useCartStore.getState().items).toHaveLength(2);

    await userEvent.click(within(notice).getByRole("button", { name: "OK, got it" }));
    expect(screen.queryByRole("region", { name: "We could not place your order" })).not.toBeInTheDocument();
  });

  test("400 COUPON_INVALID removes the coupon and explains it on the page", async () => {
    useCartStore.setState({ couponCode: "WELCOME10" });
    const message = "This coupon has expired.";
    mockServer(() =>
      apiError(400, "COUPON_INVALID", message, [{ field: "couponCode", message, reason: "EXPIRED" }]),
    );
    renderCheckout();
    await screen.findByText("Coupon WELCOME10");
    await userEvent.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByText("Coupon WELCOME10 could not be used")).toBeInTheDocument();
    expect(screen.getByText(/This coupon has expired. We removed it from your order/)).toBeInTheDocument();
    expect(useCartStore.getState().couponCode).toBeNull();
    expect(screen.getByTestId("location")).toHaveTextContent("/checkout");
    expect(screen.getByRole("button", { name: "Place order" })).toBeEnabled();
  });

  test("400 BELOW_MINIMUM_ORDER is shown on the page", async () => {
    mockServer(() => apiError(400, "BELOW_MINIMUM_ORDER", "The minimum order is 150.00 TL."));
    renderCheckout();
    await screen.findByRole("radio", { name: /Home/ });
    await userEvent.click(screen.getByRole("button", { name: "Place order" }));

    expect(await screen.findByText("Your order is below the minimum")).toBeInTheDocument();
    expect(screen.getByText("The minimum order is 150.00 TL.")).toBeInTheDocument();
    expect(useCartStore.getState().items).toHaveLength(2);
  });
});
