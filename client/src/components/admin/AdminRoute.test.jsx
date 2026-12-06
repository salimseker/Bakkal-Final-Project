import { screen } from "@testing-library/react";
import { Route, Routes, useLocation } from "react-router";
import { describe, expect, test } from "vitest";
import { createAuth, renderWithProviders } from "../../test/renderWithProviders.jsx";
import AdminRoute from "./AdminRoute.jsx";

const ADMIN = { id: 1, name: "Store Admin", role: "admin" };
const CUSTOMER = { id: 2, name: "Ayşe Yılmaz", role: "customer" };

function CurrentAddress() {
  const location = useLocation();
  return <p data-testid="address">{`${location.pathname}${location.search}`}</p>;
}

function renderAdminAt(route, authOverrides) {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<CurrentAddress />} />
      <Route path="/admin" element={<AdminRoute />}>
        <Route path="products" element={<h1>Admin products</h1>} />
      </Route>
    </Routes>,
    { route, auth: createAuth(authOverrides) },
  );
}

describe("AdminRoute", () => {
  test("shows a spinner while the session is loading", () => {
    renderAdminAt("/admin/products", { isLoading: true });

    expect(screen.getByRole("status")).toHaveTextContent("Checking your session…");
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  test("sends a guest to login and keeps the admin address in next", () => {
    renderAdminAt("/admin/products?stock=low", { user: null });

    expect(screen.getByTestId("address")).toHaveTextContent(
      `/login?next=${encodeURIComponent("/admin/products?stock=low")}`,
    );
  });

  test("shows the no access page to a customer", () => {
    renderAdminAt("/admin/products", { user: CUSTOMER });

    expect(screen.getByRole("heading", { name: "No access" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to the shop" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("heading", { name: "Admin products" })).not.toBeInTheDocument();
  });

  test("renders the admin page for an admin", () => {
    renderAdminAt("/admin/products", { user: ADMIN });

    expect(screen.getByRole("heading", { name: "Admin products" })).toBeInTheDocument();
  });
});
