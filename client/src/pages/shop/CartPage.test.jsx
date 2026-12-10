import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useCartStore } from "../../store/cartStore.js";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import CartPage from "./CartPage.jsx";

const CUSTOMER = { id: 3, name: "Ayşe Yılmaz", role: "customer" };

const MILK = { productId: 17, name: "Whole Milk 1 L", price: 4250, imageUrl: null, quantity: 2, stock: 30 };
const BREAD = { productId: 4, name: "Bread", price: 1500, imageUrl: null, quantity: 5, stock: 30 };

function product(line, overrides = {}) {
  return {
    id: line.productId,
    name: line.name,
    imageUrl: null,
    price: line.price,
    discountPrice: null,
    effectivePrice: line.price,
    stock: line.stock,
    ...overrides,
  };
}

function okLine(line) {
  return { productId: line.productId, requestedQuantity: line.quantity, quantity: line.quantity, product: product(line), issues: [] };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function validationAnswer(items) {
  return json({ data: { items, summary: {} } });
}

/** Routes fetch calls: `cart` answers /api/cart/validate, `coupon` answers /api/coupons/validate. */
function mockServer({ cart, coupon = () => json({}, 500) }) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
    const body = JSON.parse(options.body);
    if (url === "/api/cart/validate") return cart(body);
    if (url === "/api/coupons/validate") return coupon(body);
    throw new Error(`Unexpected request ${url}`);
  });
}

function renderCart({ user = null } = {}) {
  return renderWithProviders(<CartPage />, { route: "/cart", auth: createAuth({ user }) });
}

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState({ items: [], couponCode: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CartPage", () => {
  test("an empty cart shows Start shopping without asking the server", () => {
    const fetchMock = mockServer({ cart: () => validationAnswer([]) });
    renderCart();

    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start shopping" })).toHaveAttribute("href", "/products");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("checks the cart on open and shows the lines and the summary", async () => {
    useCartStore.setState({ items: [MILK, BREAD] });
    const fetchMock = mockServer({ cart: () => validationAnswer([okLine(MILK), okLine(BREAD)]) });
    renderCart();

    expect(screen.getByRole("status")).toHaveTextContent("Checking prices and stock…");
    expect(screen.getByRole("button", { name: "Go to checkout" })).toBeDisabled();
    await waitFor(() =>
      expect(screen.getByRole("status")).toBeEmptyDOMElement(),
    );

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      items: [
        { productId: 17, quantity: 2, price: 4250 },
        { productId: 4, quantity: 5, price: 1500 },
      ],
    });
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Your cart (2 products)");
    expect(screen.getByRole("link", { name: "Whole Milk 1 L" })).toHaveAttribute("href", "/products/17");

    const summary = screen.getByRole("region", { name: "Order summary" });
    expect(within(summary).getByText("Subtotal").nextSibling).toHaveTextContent("₺160,00");
    expect(within(summary).getByText("Delivery").nextSibling).toHaveTextContent("₺29,90");
    expect(within(summary).getByText("Total").nextSibling).toHaveTextContent("₺189,90");
    expect(within(summary).getByText(/Add ₺240,00 more for free delivery/)).toBeInTheDocument();
    expect(within(summary).getByRole("link", { name: "Go to checkout" })).toHaveAttribute("href", "/checkout");
  });

  test("lists every change the server made and updates the cart", async () => {
    const TEA = { productId: 9, name: "Black Tea", price: 9900, imageUrl: null, quantity: 1, stock: 5 };
    useCartStore.setState({ items: [MILK, BREAD, TEA] });
    mockServer({
      cart: () =>
        validationAnswer([
          { ...okLine(MILK), product: product(MILK, { effectivePrice: 4500, price: 4500 }), issues: ["PRICE_CHANGED"] },
          { ...okLine(BREAD), quantity: 3, product: product(BREAD, { stock: 3 }), issues: ["QUANTITY_REDUCED"] },
          { productId: 9, requestedQuantity: 1, quantity: 0, product: null, issues: ["UNAVAILABLE"] },
        ]),
    });
    renderCart();

    const notices = await screen.findByRole("region", { name: "Your cart was updated" });
    expect(screen.getByText("Your cart was updated: 3 changes.")).toBeInTheDocument();
    expect(within(notices).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "The price of Whole Milk 1 L changed from ₺42,50 to ₺45,00.",
      "Only 3 of Bread left, so the quantity went from 5 to 3.",
      "Black Tea is no longer sold and was removed from your cart.",
    ]);
    expect(useCartStore.getState().items.map(({ productId, price, quantity }) => [productId, price, quantity])).toEqual([
      [17, 4500, 2],
      [4, 1500, 3],
    ]);

    await userEvent.click(within(notices).getByRole("button", { name: "OK, got it" }));
    expect(screen.queryByRole("region", { name: "Your cart was updated" })).not.toBeInTheDocument();
  });

  test("below the minimum the checkout button is disabled with the reason", async () => {
    useCartStore.setState({ items: [{ ...BREAD, quantity: 2 }] });
    mockServer({ cart: () => validationAnswer([okLine({ ...BREAD, quantity: 2 })]) });
    renderCart();

    expect(await screen.findByText(/The minimum order is ₺150,00. Add ₺120,00 more/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to checkout" })).toBeDisabled();
  });

  test("a failed check shows Retry and checkout waits", async () => {
    useCartStore.setState({ items: [MILK, BREAD] });
    let attempt = 0;
    mockServer({
      cart: () => {
        attempt += 1;
        return attempt === 1
          ? json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong. Please try again." } }, 500)
          : validationAnswer([okLine(MILK), okLine(BREAD)]);
      },
    });
    renderCart();

    expect(await screen.findByText("Could not check your cart")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Go to checkout" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("link", { name: "Go to checkout" })).toBeInTheDocument();
  });

  test("changing and removing lines updates the totals; Empty cart asks first", async () => {
    useCartStore.setState({ items: [MILK, BREAD] });
    mockServer({ cart: () => validationAnswer([okLine(MILK), okLine(BREAD)]) });
    renderCart();
    await screen.findByRole("link", { name: "Go to checkout" });

    const milkStepper = screen.getByRole("group", { name: "Quantity of Whole Milk 1 L" });
    await userEvent.click(within(milkStepper).getByRole("button", { name: "Increase quantity" }));
    expect(screen.getByText("Subtotal").nextSibling).toHaveTextContent("₺202,50");

    await userEvent.click(screen.getByRole("button", { name: "Remove Bread" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("(1 product)");
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();

    await userEvent.click(screen.getByRole("button", { name: "Empty cart" }));
    const dialog = screen.getByRole("alertdialog", { name: "Empty your cart?" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Empty cart" }));
    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
  });

  test("guests are asked to log in to use a coupon", async () => {
    useCartStore.setState({ items: [MILK, BREAD] });
    mockServer({ cart: () => validationAnswer([okLine(MILK), okLine(BREAD)]) });
    renderCart();

    expect(await screen.findByRole("link", { name: "Log in to use it" })).toHaveAttribute(
      "href",
      "/login?next=%2Fcart",
    );
    expect(screen.queryByLabelText("Coupon code")).not.toBeInTheDocument();
  });

  test("a customer applies a coupon; the discount is shown and the code is kept", async () => {
    useCartStore.setState({ items: [MILK, BREAD] });
    const fetchMock = mockServer({
      cart: () => validationAnswer([okLine(MILK), okLine(BREAD)]),
      coupon: (body) => json({ data: { code: "WELCOME10", type: "percent", value: 10, discount: Math.floor(body.subtotal / 10) } }),
    });
    renderCart({ user: CUSTOMER });

    await userEvent.type(await screen.findByLabelText("Coupon code"), "welcome10");
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText(/is applied/)).toHaveTextContent("Coupon WELCOME10 is applied.");
    expect(screen.getByText("Coupon WELCOME10").nextSibling).toHaveTextContent("−₺16,00");
    expect(screen.getByText("Total").nextSibling).toHaveTextContent("₺173,90");
    expect(useCartStore.getState().couponCode).toBe("WELCOME10");
    const couponCall = fetchMock.mock.calls.find(([url]) => url === "/api/coupons/validate");
    expect(JSON.parse(couponCall[1].body)).toEqual({ code: "welcome10", subtotal: 16000 });

    await userEvent.click(screen.getByRole("button", { name: "Remove coupon WELCOME10" }));
    expect(useCartStore.getState().couponCode).toBeNull();
    expect(screen.queryByText("Coupon WELCOME10")).not.toBeInTheDocument();
  });

  test("the server's reason is shown under the coupon field", async () => {
    useCartStore.setState({ items: [MILK, BREAD] });
    mockServer({
      cart: () => validationAnswer([okLine(MILK), okLine(BREAD)]),
      coupon: () =>
        json(
          {
            error: {
              code: "COUPON_INVALID",
              message: "This coupon has expired.",
              details: [{ field: "couponCode", message: "This coupon has expired.", reason: "EXPIRED" }],
            },
          },
          400,
        ),
    });
    renderCart({ user: CUSTOMER });

    await userEvent.type(await screen.findByLabelText("Coupon code"), "OLD5");
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText("This coupon has expired.")).toBeInTheDocument();
    expect(screen.getByLabelText("Coupon code")).toHaveAttribute("aria-invalid", "true");
    expect(useCartStore.getState().couponCode).toBeNull();
  });

  test("a saved coupon that no longer works is removed with a notice", async () => {
    useCartStore.setState({ items: [MILK, BREAD], couponCode: "BIG50" });
    const message = "This coupon needs an order of at least 500.00 TL.";
    mockServer({
      cart: () => validationAnswer([okLine(MILK), okLine(BREAD)]),
      coupon: () =>
        json(
          {
            error: {
              code: "COUPON_INVALID",
              message,
              details: [{ field: "couponCode", message, reason: "MIN_ORDER" }],
            },
          },
          400,
        ),
    });
    renderCart({ user: CUSTOMER });

    expect(await screen.findByText(`Coupon BIG50 was removed: ${message}`)).toBeInTheDocument();
    expect(useCartStore.getState().couponCode).toBeNull();
  });
});
