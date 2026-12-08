import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, test } from "vitest";
import CategoryBar from "./CategoryBar.jsx";

const CATEGORIES = [
  { id: 1, name: "Bakery", slug: "bakery", icon: "🍞", productCount: 4 },
  { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs", icon: "🥛", productCount: 9 },
];

function linkTo(slug) {
  return slug ? `/products?category=${slug}` : "/products";
}

function renderBar(props) {
  return render(
    <MemoryRouter>
      <CategoryBar categories={CATEGORIES} linkTo={linkTo} {...props} />
    </MemoryRouter>,
  );
}

describe("CategoryBar", () => {
  test("shows All and one chip per category", () => {
    renderBar();

    const nav = screen.getByRole("navigation", { name: "Categories" });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("href", "/products");
    expect(screen.getByRole("link", { name: "Dairy & Eggs" })).toHaveAttribute(
      "href",
      "/products?category=dairy-eggs",
    );
  });

  test("marks the active category", () => {
    renderBar({ activeSlug: "bakery" });

    expect(screen.getByRole("link", { name: "Bakery" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "All" })).not.toHaveAttribute("aria-current");
  });

  test("marks All when no category is chosen", () => {
    renderBar();

    expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "true");
  });

  test("shows placeholders while loading and nothing without categories", () => {
    const { container, rerender } = renderBar({ isLoading: true });
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(container.querySelectorAll(".skeleton").length).toBeGreaterThan(0);

    rerender(
      <MemoryRouter>
        <CategoryBar categories={[]} linkTo={linkTo} />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
