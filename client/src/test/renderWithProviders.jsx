// Test helper: renders `ui` inside a router, the toast provider and a fake
// auth context. Pass `auth` to override user, isLoading or the auth actions.

import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { AuthContext } from "../context/auth.js";
import { ToastProvider } from "../context/ToastContext.jsx";

export function createAuth(overrides = {}) {
  return {
    user: null,
    isLoading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refresh: vi.fn(),
    setUser: vi.fn(),
    ...overrides,
  };
}

export function renderWithProviders(ui, { route = "/", auth = createAuth() } = {}) {
  const result = render(
    <MemoryRouter initialEntries={[route]}>
      <ToastProvider>
        <AuthContext.Provider value={auth}>{ui}</AuthContext.Provider>
      </ToastProvider>
    </MemoryRouter>,
  );
  return { ...result, auth };
}
