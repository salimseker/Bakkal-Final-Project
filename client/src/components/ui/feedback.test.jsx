// Loading, empty and error state components.

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import EmptyState from "./EmptyState.jsx";
import ErrorMessage from "./ErrorMessage.jsx";
import Skeleton from "./Skeleton.jsx";
import Spinner from "./Spinner.jsx";

describe("Spinner", () => {
  test("announces a loading label by default", () => {
    render(<Spinner />);

    expect(screen.getByRole("status")).toHaveTextContent("Loading…");
  });

  test("is decorative when the label is null", () => {
    const { container } = render(<Spinner label={null} />);

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
  });
});

describe("Skeleton", () => {
  test("renders one hidden placeholder with the given size", () => {
    const { container } = render(<Skeleton shape="rect" width={200} height={120} />);

    const skeleton = container.firstChild;
    expect(skeleton).toHaveClass("skeleton", "skeleton--rect");
    expect(skeleton).toHaveAttribute("aria-hidden", "true");
    expect(skeleton).toHaveStyle({ width: "200px", height: "120px" });
  });

  test("renders several lines inside one hidden group", () => {
    const { container } = render(<Skeleton count={3} />);

    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelectorAll(".skeleton--text")).toHaveLength(3);
  });
});

describe("EmptyState", () => {
  test("shows the title, description and action", () => {
    render(
      <EmptyState
        title="No products match your filters"
        description="Try another category."
        action={<button type="button">Clear filters</button>}
      />,
    );

    expect(screen.getByText("No products match your filters")).toBeInTheDocument();
    expect(screen.getByText("Try another category.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear filters" })).toBeInTheDocument();
  });
});

describe("ErrorMessage", () => {
  test("is announced as an alert with a default title and the message", () => {
    render(<ErrorMessage message="Network error" />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Something went wrong");
    expect(alert).toHaveTextContent("Network error");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  test("calls onRetry when Retry is clicked", async () => {
    const handleRetry = vi.fn();
    render(<ErrorMessage title="Could not load orders" onRetry={handleRetry} />);

    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(handleRetry).toHaveBeenCalledTimes(1);
  });
});
