import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import { ApiError } from "../../api/http.js";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import LoginPage from "./LoginPage.jsx";

const CUSTOMER = { id: 3, name: "Ayşe Yılmaz", role: "customer" };

function renderLogin(auth, route = "/login") {
  return renderWithProviders(<LoginPage />, { auth, route });
}

describe("LoginPage", () => {
  test("shows field errors without calling the server", async () => {
    const auth = createAuth();
    renderLogin(auth);

    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(screen.getByLabelText(/email/i)).toHaveAccessibleDescription("Email is required.");
    expect(screen.getByLabelText(/password/i)).toHaveAccessibleDescription(
      "Password is required.",
    );
    expect(auth.login).not.toHaveBeenCalled();
  });

  test("logs in with the trimmed email and greets the user", async () => {
    const auth = createAuth({ login: vi.fn().mockResolvedValue(CUSTOMER) });
    renderLogin(auth);

    await userEvent.type(screen.getByLabelText(/email/i), " ayse@example.com ");
    await userEvent.type(screen.getByLabelText(/password/i), "secret123");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(auth.login).toHaveBeenCalledWith({ email: "ayse@example.com", password: "secret123" });
    expect(await screen.findByText("Welcome back, Ayşe Yılmaz!")).toBeInTheDocument();
  });

  test("shows the server's message for wrong credentials", async () => {
    const error = new ApiError({
      status: 401,
      code: "INVALID_CREDENTIALS",
      message: "Email or password is incorrect.",
    });
    const auth = createAuth({ login: vi.fn().mockRejectedValue(error) });
    renderLogin(auth);

    await userEvent.type(screen.getByLabelText(/email/i), "ayse@example.com");
    await userEvent.type(screen.getByLabelText(/password/i), "wrong1234");
    await userEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Email or password is incorrect.");
    expect(screen.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  test("keeps the next page in the register link", () => {
    renderLogin(createAuth(), "/login?next=%2Fcheckout");

    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/register?next=%2Fcheckout",
    );
  });
});
