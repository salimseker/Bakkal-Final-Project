import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import Button from "./Button.jsx";
import { buttonClassName } from "./buttonClassName.js";

describe("Button", () => {
  test("renders a type=button primary medium button by default", () => {
    render(<Button>Save</Button>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("btn", "btn--primary", "btn--md");
  });

  test("applies variant, size, full width and extra classes", () => {
    render(
      <Button variant="danger" size="sm" isFullWidth className="extra">
        Delete
      </Button>,
    );

    expect(screen.getByRole("button", { name: "Delete" })).toHaveClass(
      "btn--danger",
      "btn--sm",
      "btn--full",
      "extra",
    );
  });

  test("calls onClick when clicked", async () => {
    const handleClick = vi.fn();
    render(<Button onClick={handleClick}>Add</Button>);

    await userEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  test("is disabled and busy while loading, and ignores clicks", async () => {
    const handleClick = vi.fn();
    render(
      <Button isLoading onClick={handleClick}>
        Saving
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Saving" });
    await userEvent.click(button);

    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveClass("btn--loading");
    expect(handleClick).not.toHaveBeenCalled();
  });

  test("respects the disabled prop", () => {
    render(<Button disabled>Next</Button>);

    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });
});

describe("buttonClassName", () => {
  test("builds the same classes for links styled as buttons", () => {
    expect(buttonClassName({ variant: "secondary", size: "lg" })).toBe("btn btn--secondary btn--lg");
    expect(buttonClassName()).toBe("btn btn--primary btn--md");
  });
});
