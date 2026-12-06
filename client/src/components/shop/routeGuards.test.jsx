import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { describe, expect, test } from "vitest";
import { AuthContext } from "../../context/auth.js";
import GuestRoute from "./GuestRoute.jsx";
import ProtectedRoute from "./ProtectedRoute.jsx";
import { safeNextPath } from "./safeNextPath.js";

const CUSTOMER = { id: 3, name: "Ayşe", role: "customer" };
const ADMIN = { id: 1, name: "Admin", role: "admin" };

function CurrentLocation() {
  const location = useLocation();
  return <p>at {`${location.pathname}${location.search}`}</p>;
}

function renderAt(path, { user = null, isLoading = false } = {}) {
  return render(
    <AuthContext.Provider value={{ user, isLoading }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route element={<ProtectedRoute />}>
            <Route path="/orders" element={<h1>My orders</h1>} />
          </Route>
          <Route element={<GuestRoute />}>
            <Route path="/login" element={<h1>Log in</h1>} />
          </Route>
          <Route path="*" element={<CurrentLocation />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe("ProtectedRoute", () => {
  test("shows a spinner while the session is checked", () => {
    renderAt("/orders", { isLoading: true });
    expect(screen.getByRole("status")).toHaveTextContent("Checking your session");
  });

  test("sends a guest to login with the page as next", () => {
    renderAt("/orders?status=past");
    expect(screen.getByRole("heading", { name: "Log in" })).toBeInTheDocument();
  });

  test("shows the page to a customer", () => {
    renderAt("/orders", { user: CUSTOMER });
    expect(screen.getByRole("heading", { name: "My orders" })).toBeInTheDocument();
  });

  test("sends an admin to the admin panel", () => {
    renderAt("/orders", { user: ADMIN });
    expect(screen.getByText("at /admin")).toBeInTheDocument();
  });
});

describe("GuestRoute", () => {
  test("shows the login page to a guest", () => {
    renderAt("/login");
    expect(screen.getByRole("heading", { name: "Log in" })).toBeInTheDocument();
  });

  test("sends a logged-in customer to the next page", () => {
    renderAt("/login?next=%2Fcheckout", { user: CUSTOMER });
    expect(screen.getByText("at /checkout")).toBeInTheDocument();
  });

  test("ignores an off-site next page", () => {
    renderAt("/login?next=%2F%2Fevil.example", { user: CUSTOMER });
    expect(screen.getByText("at /")).toBeInTheDocument();
  });
});

describe("safeNextPath", () => {
  test("accepts same-site paths only", () => {
    expect(safeNextPath("/checkout")).toBe("/checkout");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath(null, "/admin")).toBe("/admin");
  });
});
