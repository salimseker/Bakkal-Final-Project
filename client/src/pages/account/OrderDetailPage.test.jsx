import { act, render, screen, waitFor, within } from "@testing-library/react";
import { Route, Routes } from "react-router";
import { afterEach, describe, expect, test, vi } from "vitest";
import OrderTimeline from "../../components/shop/OrderTimeline.jsx";
import { timelineSteps } from "../../components/shop/orderTimelineSteps.js";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import OrderDetailPage from "./OrderDetailPage.jsx";

const CUSTOMER = { id: 3, name: "Ayşe", role: "customer" };
const RECEIVED_AT = "2026-12-13T11:05:00.000Z";
const PREPARING_AT = "2026-12-13T11:20:00.000Z";

function makeOrder(overrides = {}) {
  return {
    id: 1042,
    status: "preparing",
    paymentMethod: "cash",
    address: { title: "Home", city: "İstanbul", district: "Kadıköy", fullAddress: "Moda Cad. No: 12 D: 4" },
    items: [{ productId: 17, productName: "Whole Milk 1 L", unitPrice: 4250, quantity: 2, lineTotal: 8500 }],
    subtotal: 29040,
    discount: 2904,
    deliveryFee: 2990,
    total: 29126,
    couponCode: "WELCOME10",
    note: "Please ring the bell twice.",
    history: [
      { status: "received", changedAt: RECEIVED_AT },
      { status: "preparing", changedAt: PREPARING_AT },
    ],
    canCancel: false,
    createdAt: RECEIVED_AT,
    updatedAt: PREPARING_AT,
    ...overrides,
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function renderDetail(route = "/orders/1042") {
  return renderWithProviders(
    <Routes>
      <Route path="/orders/:id" element={<OrderDetailPage />} />
    </Routes>,
    { route, auth: createAuth({ user: CUSTOMER }) },
  );
}

/** Waits until the current timeline step reads `text` (label, state). */
function expectCurrentStep(text) {
  return waitFor(() =>
    expect(document.querySelector(".order-timeline [aria-current=step]")).toHaveTextContent(text),
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("timelineSteps", () => {
  test("marks done, current and upcoming steps with their times", () => {
    expect(timelineSteps("preparing", makeOrder().history)).toEqual([
      { status: "received", state: "done", time: RECEIVED_AT, isCurrent: false },
      { status: "preparing", state: "current", time: PREPARING_AT, isCurrent: true },
      { status: "on_the_way", state: "upcoming", time: undefined, isCurrent: false },
      { status: "delivered", state: "upcoming", time: undefined, isCurrent: false },
    ]);
  });

  test("a delivered order has every step done, the last one current", () => {
    const steps = timelineSteps("delivered", []);
    expect(steps.map((step) => step.state)).toEqual(["done", "done", "done", "done"]);
    expect(steps.at(-1).isCurrent).toBe(true);
  });

  test("a cancelled order stops at the steps it reached and ends with Cancelled", () => {
    const history = [
      { status: "received", changedAt: RECEIVED_AT },
      { status: "cancelled", changedAt: PREPARING_AT },
    ];
    expect(timelineSteps("cancelled", history).map((step) => [step.status, step.state])).toEqual([
      ["received", "done"],
      ["cancelled", "current"],
    ]);
  });
});

describe("OrderTimeline", () => {
  test("says each state in words and marks the current step", () => {
    render(<OrderTimeline status="preparing" history={makeOrder().history} />);
    const steps = screen.getAllByRole("listitem");

    expect(steps[0]).toHaveTextContent("Received, completed");
    expect(steps[1]).toHaveTextContent("Preparing, current step");
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    expect(steps[2]).toHaveTextContent("On the way, not reached yet");
    expect(within(steps[0]).getByText(/13 Dec 2026/)).toHaveAttribute("datetime", RECEIVED_AT);
  });
});

describe("OrderDetailPage", () => {
  test("shows the timeline, products, address, payment, note and totals", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(json({ data: makeOrder() }));
    renderDetail();

    expect(await screen.findByRole("heading", { level: 1, name: "Order #1042" })).toBeInTheDocument();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/orders/1042");
    expect(screen.getByRole("rowheader", { name: "Whole Milk 1 L" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Whole Milk 1 L" })).toHaveAttribute("href", "/products/17");
    expect(screen.getByText("Moda Cad. No: 12 D: 4", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Cash at the door")).toBeInTheDocument();
    expect(screen.getByText("Please ring the bell twice.")).toBeInTheDocument();
    expect(screen.getByText("Coupon WELCOME10").nextSibling).toHaveTextContent("−₺29,04");
    expect(screen.getByText("Total", { selector: "dt" }).nextSibling).toHaveTextContent("₺291,26");
    expect(screen.getByText("This page updates itself every 30 seconds.")).toBeInTheDocument();
  });

  test("asks again every 30 seconds until the order is final, then stops", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const answers = [makeOrder(), makeOrder({ status: "on_the_way" }), makeOrder({ status: "delivered" })];
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => json({ data: answers.shift() ?? makeOrder({ status: "delivered" }) }));
    renderDetail();
    await expectCurrentStep("Preparing, current step");

    await act(() => vi.advanceTimersByTimeAsync(30_000));
    await expectCurrentStep("On the way, current step");

    await act(() => vi.advanceTimersByTimeAsync(30_000));
    await expectCurrentStep("Delivered, completed");
    expect(screen.queryByText("This page updates itself every 30 seconds.")).not.toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(90_000));
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test("stops asking when the page is closed", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async () => json({ data: makeOrder() }));
    const { unmount } = renderDetail();
    await expectCurrentStep("Preparing, current step");

    unmount();
    await act(() => vi.advanceTimersByTimeAsync(120_000));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("another customer's order or a wrong id shows Order not found", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(json({ error: { code: "NOT_FOUND", message: "Order not found." } }, 404));
    renderDetail("/orders/77");
    expect(await screen.findByRole("heading", { level: 1, name: "Order not found" })).toBeInTheDocument();

    fetchMock.mockClear();
    renderDetail("/orders/abc");
    expect(screen.getAllByRole("heading", { level: 1, name: "Order not found" })).toHaveLength(2);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
