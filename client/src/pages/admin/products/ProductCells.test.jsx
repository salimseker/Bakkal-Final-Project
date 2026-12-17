import { fireEvent, render } from "@testing-library/react";
import { describe, expect, test } from "vitest";
import { ProductThumb } from "./ProductCells.jsx";

const PHOTO = "https://images.example.com/milk.jpg";
const OTHER_PHOTO = "https://images.example.com/bread.jpg";

function thumbOf(container) {
  return container.querySelector(".product-thumb");
}

describe("ProductThumb", () => {
  test("shows the product picture as a decorative image", () => {
    const { container } = render(<ProductThumb product={{ imageUrl: PHOTO }} />);

    const image = container.querySelector("img");
    expect(image).toHaveAttribute("src", PHOTO);
    expect(image).toHaveAttribute("alt", "");
  });

  test("shows the placeholder when the product has no picture", () => {
    const { container } = render(<ProductThumb product={{ imageUrl: null }} />);

    expect(container.querySelector("img")).toBeNull();
    expect(thumbOf(container)).toHaveClass("product-thumb--empty");
  });

  test("falls back to the placeholder when the picture cannot be loaded", () => {
    const { container } = render(<ProductThumb product={{ imageUrl: PHOTO }} />);

    fireEvent.error(container.querySelector("img"));

    expect(container.querySelector("img")).toBeNull();
    expect(thumbOf(container)).toHaveClass("product-thumb--empty");
    expect(thumbOf(container)).toHaveAttribute("aria-hidden", "true");
  });

  test("tries again when the product gets a new picture", () => {
    const { container, rerender } = render(<ProductThumb product={{ imageUrl: PHOTO }} />);
    fireEvent.error(container.querySelector("img"));

    rerender(<ProductThumb product={{ imageUrl: OTHER_PHOTO }} />);

    expect(container.querySelector("img")).toHaveAttribute("src", OTHER_PHOTO);
  });
});
