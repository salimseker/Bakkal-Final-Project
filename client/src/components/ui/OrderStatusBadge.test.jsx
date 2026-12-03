import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import Badge from "./Badge.jsx";
import OrderStatusBadge from "./OrderStatusBadge.jsx";
import { ORDER_STATUS_FLOW, getOrderStatus } from "./orderStatus.js";

describe("Badge", () => {
  test("renders its text with the tone class", () => {
    render(<Badge tone="danger">-20%</Badge>);

    expect(screen.getByText("-20%")).toHaveClass("badge", "badge--danger");
  });

  test("uses the neutral tone by default", () => {
    render(<Badge>New</Badge>);

    expect(screen.getByText("New")).toHaveClass("badge--neutral");
  });
});

describe("OrderStatusBadge", () => {
  test.each([
    ["received", "Received", "badge--warning"],
    ["preparing", "Preparing", "badge--info"],
    ["on_the_way", "On the way", "badge--info"],
    ["delivered", "Delivered", "badge--success"],
    ["cancelled", "Cancelled", "badge--danger"],
  ])("shows %s as text %s with class %s", (status, label, toneClass) => {
    render(<OrderStatusBadge status={status} />);

    expect(screen.getByText(label)).toHaveClass("badge", "badge--dot", toneClass);
  });

  test("falls back to a neutral badge for an unknown status", () => {
    render(<OrderStatusBadge status="lost" />);

    expect(screen.getByText("lost")).toHaveClass("badge--neutral");
  });
});

describe("getOrderStatus", () => {
  test("does not treat object prototype keys as statuses", () => {
    expect(getOrderStatus("toString")).toEqual({ label: "toString", tone: "neutral" });
    expect(getOrderStatus(undefined)).toEqual({ label: "Unknown", tone: "neutral" });
  });

  test("lists the normal flow without the cancelled state", () => {
    expect(ORDER_STATUS_FLOW).toEqual(["received", "preparing", "on_the_way", "delivered"]);
  });
});
