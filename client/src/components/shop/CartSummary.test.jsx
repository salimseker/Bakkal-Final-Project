import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, test } from "vitest";
import { cartTotals } from "../../utils/cartTotals.js";
import CartSummary from "./CartSummary.jsx";

const WELCOME10 = { type: "percent", value: 10 };

function renderSummary(props) {
  render(
    <MemoryRouter>
      <CartSummary {...props} />
    </MemoryRouter>,
  );
  return screen.getByRole("region", { name: "Order summary" });
}

/** The value next to a label in the summary list, e.g. valueOf("Total"). */
function valueOf(summary, label) {
  const term = within(summary).getByText(label, { selector: "dt" });
  return term.nextElementSibling.textContent;
}

describe("CartSummary", () => {
  test("the wireframe example: 29 040 − 10 % + 2 990 = ₺291,26", () => {
    const totals = cartTotals({ subtotal: 29_040, coupon: WELCOME10 });
    expect(totals).toMatchObject({ discount: 2_904, deliveryFee: 2_990, total: 29_126 });

    const summary = renderSummary({ totals, couponCode: "WELCOME10" });

    expect(valueOf(summary, "Subtotal")).toBe("₺290,40");
    expect(valueOf(summary, "Coupon WELCOME10")).toBe("−₺29,04");
    expect(valueOf(summary, "Delivery")).toBe("₺29,90");
    expect(valueOf(summary, "Total")).toBe("₺291,26");
    expect(summary).toHaveTextContent("Add ₺109,60 more for free delivery (from ₺400,00).");
    expect(within(summary).getByRole("link", { name: "Go to checkout" })).toHaveAttribute("href", "/checkout");
  });

  test("free delivery from ₺400 and no coupon row without a discount", () => {
    const summary = renderSummary({ totals: cartTotals({ subtotal: 40_000 }) });

    expect(valueOf(summary, "Delivery")).toBe("Free");
    expect(valueOf(summary, "Total")).toBe("₺400,00");
    expect(summary).toHaveTextContent("Your order ships free.");
    expect(within(summary).queryByText(/^Coupon/)).not.toBeInTheDocument();
  });

  test("below the minimum the button is disabled and the reason is written out", () => {
    const summary = renderSummary({ totals: cartTotals({ subtotal: 12_000 }) });

    const button = within(summary).getByRole("button", { name: "Go to checkout" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription("The minimum order is ₺150,00. Add ₺30,00 more to check out.");
    expect(within(summary).queryByRole("link", { name: "Go to checkout" })).not.toBeInTheDocument();
  });

  test("another reason (cart being checked) also blocks checkout", () => {
    const summary = renderSummary({
      totals: cartTotals({ subtotal: 20_000 }),
      blockedReason: "Checking prices and stock…",
    });

    expect(within(summary).getByRole("button", { name: "Go to checkout" })).toHaveAccessibleDescription(
      "Checking prices and stock…",
    );
  });
});
