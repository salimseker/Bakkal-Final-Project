import { screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { renderWithProviders } from "../../test/renderWithProviders.jsx";
import StatCard from "./StatCard.jsx";

describe("StatCard", () => {
  test("links to its list and says the status in words", () => {
    renderWithProviders(
      <StatCard label="Waiting orders" value="3" note="Needs attention" tone="warning" to="/admin/orders" />,
    );

    const link = screen.getByRole("link", { name: /Waiting orders\s*3\s*Needs attention/ });
    expect(link).toHaveAttribute("href", "/admin/orders");
    expect(link).toHaveClass("stat-card--warning");
  });

  test("is a plain box without a link", () => {
    renderWithProviders(<StatCard label="Orders today" value="0" />);

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Orders today")).toBeInTheDocument();
  });
});
