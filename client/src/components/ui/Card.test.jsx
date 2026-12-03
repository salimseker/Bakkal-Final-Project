import { render, screen } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import Card from "./Card.jsx";

describe("Card", () => {
  test("renders a div with medium padding by default", () => {
    render(<Card>Content</Card>);

    const card = screen.getByText("Content");
    expect(card.tagName).toBe("DIV");
    expect(card).toHaveClass("card", "card--padding-md");
  });

  test("renders another element and passes attributes through", () => {
    render(
      <Card as="section" padding="none" aria-label="Order summary">
        Summary
      </Card>,
    );

    const card = screen.getByRole("region", { name: "Order summary" });
    expect(card).toHaveClass("card--padding-none");
  });
});
