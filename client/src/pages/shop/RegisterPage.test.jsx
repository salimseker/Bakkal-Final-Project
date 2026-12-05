import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { ApiError } from "../../api/http.js";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import RegisterPage from "./RegisterPage.jsx";

async function fillForm({ password = "secret123", confirmPassword = password } = {}) {
  await userEvent.type(screen.getByLabelText(/full name/i), "Ayşe Yılmaz");
  await userEvent.type(screen.getByLabelText(/^email/i), "ayse@example.com");
  await userEvent.type(screen.getByLabelText(/mobile phone/i), "05321234567");
  await userEvent.type(screen.getByLabelText(/^password/i), password);
  await userEvent.type(screen.getByLabelText(/repeat password/i), confirmPassword);
}

function submit() {
  return userEvent.click(screen.getByRole("button", { name: "Create account" }));
}

describe("RegisterPage", () => {
  test("checks that both passwords match", async () => {
    const auth = createAuth();
    renderWithProviders(<RegisterPage />, { auth, route: "/register" });

    await fillForm({ confirmPassword: "secret124" });
    await submit();

    expect(screen.getByLabelText(/repeat password/i)).toHaveAccessibleDescription(
      "Passwords do not match.",
    );
    expect(auth.register).not.toHaveBeenCalled();
  });

  test("sends the fields without the repeated password", async () => {
    const register = vi.fn().mockResolvedValue({ id: 9, name: "Ayşe Yılmaz", role: "customer" });
    const auth = createAuth({ register });
    renderWithProviders(<RegisterPage />, { auth, route: "/register" });

    await fillForm();
    await submit();

    expect(register).toHaveBeenCalledWith({
      name: "Ayşe Yılmaz",
      email: "ayse@example.com",
      phone: "05321234567",
      password: "secret123",
    });
    expect(await screen.findByText("Welcome to Bakkal, Ayşe Yılmaz!")).toBeInTheDocument();
  });

  test("shows a taken email under the email field", async () => {
    const error = new ApiError({
      status: 409,
      code: "EMAIL_TAKEN",
      message: "An account with this email already exists.",
    });
    const auth = createAuth({ register: vi.fn().mockRejectedValue(error) });
    renderWithProviders(<RegisterPage />, { auth, route: "/register" });

    await fillForm();
    await submit();

    expect(await screen.findByText("An account with this email already exists.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^email/i)).toHaveAccessibleDescription(
      "An account with this email already exists.",
    );
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("shows server field errors under the fields", async () => {
    const error = new ApiError({
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Some fields are invalid.",
      details: [{ field: "phone", message: "Enter an 11-digit mobile number starting with 05." }],
    });
    const auth = createAuth({ register: vi.fn().mockRejectedValue(error) });
    renderWithProviders(<RegisterPage />, { auth, route: "/register" });

    await fillForm();
    await submit();

    expect(await screen.findByRole("alert")).toHaveTextContent("Some fields are invalid.");
    expect(screen.getByLabelText(/mobile phone/i)).toHaveAccessibleDescription(
      /Enter an 11-digit mobile number starting with 05\./,
    );
  });
});
