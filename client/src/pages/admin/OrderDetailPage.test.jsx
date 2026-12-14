import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { changeOrderStatus, getAdminOrder } from "../../api/admin/orders.js";
import { ApiError } from "../../api/http.js";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import OrderDetailPage from "./OrderDetailPage.jsx";

vi.mock("../../api/admin/orders.js", () => ({ getAdminOrder: vi.fn(), changeOrderStatus: vi.fn() }));

const ORDER = {
  id: 1042,
  status: "preparing",
  paymentMethod: "card",
  address: { title: "Home", city: "İstanbul", district: "Kadıköy", fullAddress: "Moda Cad. No: 12 D: 4" },
  items: [
    { productId: 17, productName: "Whole Milk 1 L", unitPrice: 4250, quantity: 2, lineTotal: 8500 },
    { productId: 9, productName: "Bread", unitPrice: 1500, quantity: 1, lineTotal: 1500 },
  ],
  subtotal: 10000,
  discount: 1000,
  deliveryFee: 0,
  total: 9000,
  couponCode: "WELCOME10",
  note: "Please ring the bell twice.",
  history: [
    { status: "received", changedAt: "2026-12-14T06:41:00.000Z", changedBy: { id: 3, name: "Ayşe Yılmaz" } },
    { status: "preparing", changedAt: "2026-12-14T07:05:00.000Z", changedBy: { id: 1, name: "Bakkal Admin" } },
  ],
  canCancel: true,
  customer: { id: 3, name: "Ayşe Yılmaz", email: "ayse@example.com", phone: "05321234567" },
  createdAt: "2026-12-14T06:41:00.000Z",
};

function renderPage(id = "1042") {
  return renderWithProviders(
    <Routes>
      <Route path="/admin/orders" element={<h1>Order list</h1>} />
      <Route path="/admin/orders/:id" element={<OrderDetailPage />} />
    </Routes>,
    { route: `/admin/orders/${id}` },
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  getAdminOrder.mockResolvedValue({ data: ORDER });
});

describe("OrderDetailPage", () => {
  test("shows customer, delivery, items, totals and history", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Order #1042" })).toBeInTheDocument();
    expect(getAdminOrder).toHaveBeenCalledWith("1042", expect.anything());

    const customer = screen.getByRole("region", { name: "Customer" });
    expect(within(customer).getByRole("link", { name: "ayse@example.com" })).toHaveAttribute(
      "href",
      "mailto:ayse@example.com",
    );
    expect(within(customer).getByRole("link", { name: "05321234567" })).toHaveAttribute("href", "tel:05321234567");

    const delivery = screen.getByRole("region", { name: "Delivery" });
    expect(within(delivery).getByText("Moda Cad. No: 12 D: 4")).toBeInTheDocument();
    expect(within(delivery).getByText("Card at the door")).toBeInTheDocument();
    expect(within(delivery).getByText("Please ring the bell twice.")).toBeInTheDocument();

    const items = screen.getByRole("region", { name: "Items" });
    expect(within(items).getByText("Whole Milk 1 L")).toBeInTheDocument();
    expect(within(items).getByText("Discount (WELCOME10)")).toBeInTheDocument();
    expect(within(items).getByText("−₺10,00")).toBeInTheDocument();
    expect(within(items).getByText("Free")).toBeInTheDocument();
    expect(within(items).getByText("₺90,00")).toBeInTheDocument();

    const history = screen.getByRole("region", { name: "History" });
    expect(within(history).getAllByRole("listitem")).toHaveLength(2);
    expect(within(history).getByText(/by Bakkal Admin/)).toBeInTheDocument();
  });

  test("leaves out an empty discount and shows that there is no note", async () => {
    getAdminOrder.mockResolvedValue({
      data: { ...ORDER, discount: 0, couponCode: null, note: null, deliveryFee: 2990 },
    });
    renderPage();

    const items = await screen.findByRole("region", { name: "Items" });
    expect(within(items).queryByText(/Discount/)).not.toBeInTheDocument();
    expect(within(items).getByText("₺29,90")).toBeInTheDocument();
    expect(screen.getByText("No note")).toBeInTheDocument();
  });

  test("shows a not found message with a way back", async () => {
    getAdminOrder.mockRejectedValue(new ApiError({ status: 404, code: "NOT_FOUND", message: "Order not found." }));
    renderPage("999");

    expect(await screen.findByText("Order not found")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Back to orders" }));
    expect(screen.getByRole("heading", { name: "Order list" })).toBeInTheDocument();
  });

  test("shows other errors with Retry", async () => {
    getAdminOrder.mockRejectedValueOnce(new ApiError({ status: 0, code: "NETWORK_ERROR", message: "No connection." }));
    renderPage();

    expect(await screen.findByText("No connection.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { name: "Order #1042" })).toBeInTheDocument();
  });
});

describe("OrderDetailPage: status actions", () => {
  test("moves the order to the next status and reloads it", async () => {
    changeOrderStatus.mockResolvedValue({ ...ORDER, status: "on_the_way" });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Move to On the way" }));

    expect(changeOrderStatus).toHaveBeenCalledWith(1042, "on_the_way");
    expect(await screen.findByText("Order #1042 is now on the way.")).toBeInTheDocument();
    await waitFor(() => expect(getAdminOrder).toHaveBeenCalledTimes(2));
  });

  test("cancels only after the confirmation", async () => {
    changeOrderStatus.mockResolvedValue({ ...ORDER, status: "cancelled" });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
    const dialog = screen.getByRole("alertdialog", { name: "Cancel order #1042?" });
    expect(changeOrderStatus).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel order" }));

    expect(changeOrderStatus).toHaveBeenCalledWith(1042, "cancelled");
    expect(await screen.findByText("Order #1042 was cancelled. Its items are back in stock.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  });

  test("keeps the order when the admin changes their mind", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep order" }));

    expect(changeOrderStatus).not.toHaveBeenCalled();
  });

  test("offers no actions for a delivered order", async () => {
    getAdminOrder.mockResolvedValue({ data: { ...ORDER, status: "delivered", canCancel: false } });
    renderPage();

    await screen.findByRole("heading", { name: "Order #1042" });
    expect(screen.queryByRole("button", { name: /^Move to/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel order" })).not.toBeInTheDocument();
  });
});
