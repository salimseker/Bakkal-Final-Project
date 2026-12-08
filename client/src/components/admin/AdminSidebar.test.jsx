import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import { describe, expect, test, vi } from "vitest";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import AdminSidebar from "./AdminSidebar.jsx";

const ADMIN = { id: 1, name: "Store Admin", role: "admin" };

function renderSidebar({ route = "/admin/products", logout = vi.fn().mockResolvedValue() } = {}) {
  return renderWithProviders(
    <Routes>
      <Route path="/" element={<h1>Shop home</h1>} />
      <Route path="/admin/*" element={<AdminSidebar />} />
    </Routes>,
    { route, auth: createAuth({ user: ADMIN, logout }) },
  );
}

describe("AdminSidebar", () => {
  test("lists every admin section and marks the current one", () => {
    renderSidebar({ route: "/admin/products" });

    const nav = screen.getByRole("navigation", { name: "Admin" });
    const links = within(nav).getAllByRole("link").map((link) => link.textContent);
    expect(links).toEqual(["Dashboard", "Products", "Low stock", "Categories", "Orders", "Coupons"]);
    expect(within(nav).getByRole("link", { name: "Products" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });

  test("marks Dashboard only on /admin itself", () => {
    renderSidebar({ route: "/admin" });

    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  });

  test("shows the signed-in admin and a link back to the shop", () => {
    renderSidebar();

    expect(screen.getByText("Store Admin")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to shop/i })).toHaveAttribute("href", "/");
  });

  test("opens and closes the small-screen menu", async () => {
    renderSidebar();
    const toggle = screen.getByRole("button", { name: "Menu" });

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Close" })).toHaveAttribute("aria-expanded", "true");
  });

  test("logs out and goes to the shop", async () => {
    const logout = vi.fn().mockResolvedValue();
    renderSidebar({ logout });

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(logout).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("heading", { name: "Shop home" })).toBeInTheDocument();
    expect(screen.getByText("You have been logged out.")).toBeInTheDocument();
  });

  test("shows the error when logout fails", async () => {
    const logout = vi.fn().mockRejectedValue(new Error("Server is down"));
    renderSidebar({ logout });

    await userEvent.click(screen.getByRole("button", { name: "Log out" }));

    expect(await screen.findByText("Server is down")).toBeInTheDocument();
    expect(screen.queryByText("You have been logged out.")).not.toBeInTheDocument();
  });
});
