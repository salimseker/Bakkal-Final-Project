import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import QuantityStepper from "./QuantityStepper.jsx";

function renderStepper(props) {
  const onChange = vi.fn();
  render(<QuantityStepper value={2} max={5} itemName="Bread" onChange={onChange} {...props} />);
  return onChange;
}

describe("QuantityStepper", () => {
  test("shows the value in a named group and steps up and down", async () => {
    const onChange = renderStepper();
    expect(screen.getByRole("group", { name: "Quantity of Bread" })).toHaveTextContent("2");

    await userEvent.click(screen.getByRole("button", { name: "Increase quantity" }));
    await userEvent.click(screen.getByRole("button", { name: "Decrease quantity" }));
    expect(onChange.mock.calls).toEqual([[3], [1]]);
  });

  test("at 1 the minus button removes the line", async () => {
    const onChange = renderStepper({ value: 1 });
    await userEvent.click(screen.getByRole("button", { name: "Remove Bread from the cart" }));
    expect(onChange).toHaveBeenCalledWith(0);
  });

  test("at the maximum the plus button stays focusable but does nothing", async () => {
    const onChange = renderStepper({ value: 5 });
    const increase = screen.getByRole("button", { name: /Increase quantity \(the most you can buy is 5\)/ });
    expect(increase).toHaveAttribute("aria-disabled", "true");

    increase.focus();
    await userEvent.keyboard("{Enter}");
    expect(increase).toHaveFocus();
    expect(onChange).not.toHaveBeenCalled();
  });

  test("works from the keyboard", async () => {
    const onChange = renderStepper();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard(" ");
    expect(onChange).toHaveBeenCalledWith(3);
  });
});
