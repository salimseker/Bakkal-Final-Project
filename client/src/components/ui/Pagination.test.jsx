import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import Pagination from "./Pagination.jsx";
import { END_ELLIPSIS, START_ELLIPSIS, getPaginationItems } from "./paginationItems.js";

describe("Pagination", () => {
  test("renders nothing for a single page", () => {
    const { container } = render(<Pagination page={1} totalPages={1} onChange={() => {}} />);

    expect(container).toBeEmptyDOMElement();
  });

  test("marks the current page and disables Previous on the first page", () => {
    render(<Pagination page={1} totalPages={5} onChange={() => {}} />);

    expect(screen.getByRole("navigation", { name: "Pagination" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Page 1" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Page 2" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("button", { name: /previous/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /next/i })).toBeEnabled();
  });

  test("calls onChange with the chosen, previous and next page", async () => {
    const handleChange = vi.fn();
    render(<Pagination page={3} totalPages={5} onChange={handleChange} />);

    await userEvent.click(screen.getByRole("button", { name: "Page 5" }));
    await userEvent.click(screen.getByRole("button", { name: /previous/i }));
    await userEvent.click(screen.getByRole("button", { name: /next/i }));

    expect(handleChange.mock.calls).toEqual([[5], [2], [4]]);
  });

  test("disables Next on the last page", () => {
    render(<Pagination page={5} totalPages={5} onChange={() => {}} />);

    expect(screen.getByRole("button", { name: /next/i })).toBeDisabled();
  });
});

describe("getPaginationItems", () => {
  test.each([
    [1, 1, [1]],
    [1, 5, [1, 2, END_ELLIPSIS, 5]],
    [4, 7, [1, 2, 3, 4, 5, 6, 7]],
    [6, 12, [1, START_ELLIPSIS, 5, 6, 7, END_ELLIPSIS, 12]],
    [12, 12, [1, START_ELLIPSIS, 11, 12]],
    [99, 3, [1, 2, 3]],
  ])("page %i of %i → %j", (page, totalPages, expected) => {
    expect(getPaginationItems(page, totalPages)).toEqual(expected);
  });
});
