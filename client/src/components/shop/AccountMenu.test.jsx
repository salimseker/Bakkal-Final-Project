import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, describe, expect, test, vi } from "vitest";
import App from "../../App.jsx";

const CUSTOMER = { id: 3, name: "Ayşe Yılmaz", email: "ayse@example.com", role: "customer" };

function CurrentPath() {
  return <p data-testid="path">{useLocation().pathname}</p>;
}

// Real AuthProvider and routes; only the network is faked.
function mockServer() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (path, { method } = {}) => {
    if (path === "/api/auth/me") return Response.json({ data: CUSTOMER });
    if (path === "/api/auth/logout" && method === "POST") return new Response(null, { status: 204 });
    // The home page loads categories and two product rows.
    if (path.startsWith("/api/categories")) return Response.json({ data: [] });
    if (path.startsWith("/api/products")) {
      return Response.json({ data: [], meta: { page: 1, limit: 8, total: 0, totalPages: 0 } });
    }
    return Response.json({ data: { status: "ok" } });
  });
}

describe("logging out from the account menu", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("goes home, not to login, from a customer-only page", async () => {
    mockServer();
    render(
      <MemoryRouter initialEntries={["/orders"]}>
        <App />
        <CurrentPath />
      </MemoryRouter>,
    );

    await userEvent.click(await screen.findByRole("button", { name: /account menu for ayşe/i }));
    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(await screen.findByText("You have been logged out.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("path")).toHaveTextContent(/^\/$/));
    expect(screen.getByRole("link", { name: "Log in" })).toBeInTheDocument();
  });
});
