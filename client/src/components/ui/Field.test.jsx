import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import Field from "./Field.jsx";

describe("Field", () => {
  test("links the label to an input and passes props through", async () => {
    const handleChange = vi.fn();
    render(<Field label="E-mail" type="email" name="email" onChange={handleChange} />);

    const input = screen.getByLabelText("E-mail");
    await userEvent.type(input, "a");

    expect(input.tagName).toBe("INPUT");
    expect(input).toHaveAttribute("type", "email");
    expect(input).toHaveAttribute("name", "email");
    expect(handleChange).toHaveBeenCalled();
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(input).not.toHaveAttribute("aria-describedby");
  });

  test("describes the control with its hint and error", () => {
    render(<Field label="Password" hint="At least 8 characters" error="Password is too short" />);

    const input = screen.getByLabelText("Password");

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("At least 8 characters Password is too short");
  });

  test("marks required fields without adding the star to the accessible name", () => {
    render(<Field label="Full name" required />);

    const input = screen.getByRole("textbox", { name: "Full name" });
    expect(input).toBeRequired();
  });

  test("renders a select with its options", () => {
    render(
      <Field as="select" label="Category" defaultValue="2">
        <option value="1">Fruit</option>
        <option value="2">Dairy</option>
      </Field>,
    );

    expect(screen.getByRole("combobox", { name: "Category" })).toHaveValue("2");
  });

  test("renders a textarea and uses a given id", () => {
    render(<Field as="textarea" label="Note" id="order-note" rows={3} />);

    const textarea = screen.getByLabelText("Note");
    expect(textarea.tagName).toBe("TEXTAREA");
    expect(textarea).toHaveAttribute("id", "order-note");
  });
});
