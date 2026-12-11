import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useCartStore } from "../../store/cartStore.js";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import CheckoutPage from "./CheckoutPage.jsx";

const CUSTOMER = { id: 3, name: "Ayşe", role: "customer" };
const HOME = { id: 5, title: "Home", city: "İstanbul", district: "Kadıköy", fullAddress: "Moda Cad. No: 12 D: 4", isDefault: true };
const WORK = { id: 6, title: "Work", city: "İstanbul", district: "Şişli", fullAddress: "Büyükdere Cad. No: 100", isDefault: false };
const MILK = { productId: 17, name: "Whole Milk 1 L", price: 4250, imageUrl: null, quantity: 2, stock: 30 };
const RICE = { productId: 30, name: "Rice 1 kg", price: 7900, imageUrl: null, quantity: 1, stock: 30 };

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function mockServer({ addresses = [HOME, WORK], onCreate } = {}) {
  const state = { addresses };
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (url, options) => {
    if (url === "/api/addresses" && options.method === "GET") return json({ data: state.addresses });
    if (url === "/api/addresses" && options.method === "POST") return onCreate(JSON.parse(options.body), state);
    if (url === "/api/coupons/validate") {
      return json({ data: { code: "WELCOME10", type: "percent", value: 10, discount: 0 } });
    }
    throw new Error(`Unexpected request ${options.method} ${url}`);
  });
}

function renderCheckout() {
  return renderWithProviders(<CheckoutPage />, { route: "/checkout", auth: createAuth({ user: CUSTOMER }) });
}

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState({ items: [MILK, RICE, { ...RICE, productId: 31, name: "Bulgur 1 kg" }], couponCode: null });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CheckoutPage", () => {
  test("an empty cart sends the customer shopping", () => {
    useCartStore.setState({ items: [] });
    mockServer();
    renderCheckout();

    expect(screen.getByText("Your cart is empty")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start shopping" })).toHaveAttribute("href", "/products");
  });

  test("picks the default address first and lets the customer choose another", async () => {
    mockServer();
    renderCheckout();

    const step = screen.getByRole("group", { name: "1. Delivery address" });
    const home = await within(step).findByRole("radio", { name: /Home \(default\)/ });
    expect(home).toBeChecked();

    const work = within(step).getByRole("radio", { name: /Work/ });
    await userEvent.click(work);
    expect(work).toBeChecked();
    expect(home).not.toBeChecked();
  });

  test("without saved addresses the form is shown and the new address is picked", async () => {
    mockServer({
      addresses: [],
      onCreate: (body, state) => {
        const created = { id: 9, ...body, isDefault: true };
        state.addresses = [created];
        return json({ data: created }, 201);
      },
    });
    renderCheckout();

    const form = await screen.findByRole("form", { name: "Where should we deliver?" });
    await userEvent.type(within(form).getByLabelText(/Title/), "Home");
    await userEvent.type(within(form).getByLabelText(/City/), "İstanbul");
    await userEvent.type(within(form).getByLabelText(/District/), "Kadıköy");
    await userEvent.type(within(form).getByLabelText(/^Address/), "Moda Cad. No: 12 D: 4");
    await userEvent.click(within(form).getByRole("button", { name: "Save and use this address" }));

    expect(await screen.findByRole("radio", { name: /Home/ })).toBeChecked();
    expect(screen.queryByRole("form", { name: "Where should we deliver?" })).not.toBeInTheDocument();
  });

  test("Place order without an address asks for one", async () => {
    mockServer({ addresses: [] });
    renderCheckout();
    await screen.findByRole("form", { name: "Where should we deliver?" });

    await userEvent.click(screen.getByRole("button", { name: "Place order" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a delivery address or add a new one.");
  });

  test("offers cash or card at the door and never asks for card details", async () => {
    mockServer();
    renderCheckout();

    const payment = screen.getByRole("group", { name: "2. Payment" });
    expect(within(payment).getByRole("radio", { name: /Cash at the door/ })).toBeChecked();
    await userEvent.click(within(payment).getByRole("radio", { name: /Card at the door/ }));
    expect(within(payment).getByRole("radio", { name: /Card at the door/ })).toBeChecked();
    expect(within(payment).getByText(/We never ask for your card details online/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/card number/i)).not.toBeInTheDocument();
  });

  test("the note counts characters and stops at 250", async () => {
    mockServer();
    renderCheckout();

    const note = screen.getByLabelText("Note (optional)");
    expect(note).toHaveAttribute("maxLength", "250");
    expect(note).toHaveAccessibleDescription("0 / 250 characters");
    await userEvent.type(note, "Ring twice");
    expect(note).toHaveAccessibleDescription("10 / 250 characters");
  });

  test("the summary lists the products and totals with the applied coupon", async () => {
    useCartStore.setState({ couponCode: "WELCOME10" });
    mockServer();
    renderCheckout();

    const summary = screen.getByRole("region", { name: "Your order" });
    expect(within(summary).getByText("Whole Milk 1 L").parentElement).toHaveTextContent("Whole Milk 1 L × 2₺85,00");
    expect(within(summary).getByText("Subtotal").nextSibling).toHaveTextContent("₺243,00");
    expect(await within(summary).findByText("Coupon WELCOME10")).toBeInTheDocument();
    expect(within(summary).getByText("Coupon WELCOME10").nextSibling).toHaveTextContent("−₺24,30");
    expect(within(summary).getByText("Total").nextSibling).toHaveTextContent("₺248,60");
    expect(within(summary).getByRole("link", { name: "Edit cart" })).toHaveAttribute("href", "/cart");
  });

  test("below the minimum Place order is disabled with the reason", async () => {
    useCartStore.setState({ items: [{ ...MILK, quantity: 1 }] });
    mockServer();
    renderCheckout();

    expect(screen.getByText(/The minimum order is ₺150,00. Add ₺107,50 more/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Place order" })).toBeDisabled();
  });
});
