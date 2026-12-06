import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import App from "./App.jsx";

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe("App routes", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("renders the shop route", async () => {
    renderAt("/");

    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Welcome to Bakkal" })).toBeInTheDocument();
  });

  test("renders the 404 page for an unknown shop address", async () => {
    renderAt("/no-such-page");

    expect(await screen.findByRole("heading", { name: "Page not found" })).toBeInTheDocument();
  });

  test("sends a guest from a customer page to login", async () => {
    renderAt("/orders");

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
  });

  test("sends a guest from the admin panel to login", async () => {
    renderAt("/admin/products");

    expect(await screen.findByRole("heading", { name: "Log in" })).toBeInTheDocument();
  });
});
