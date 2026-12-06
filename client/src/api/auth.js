// Authentication and profile endpoints (API.md §2). Each function returns the
// User object (or nothing for 204 responses) and throws ApiError on failure.

import { request } from "./http.js";

export async function register({ name, email, phone, password }) {
  const { data } = await request("/api/auth/register", {
    method: "POST",
    body: { name, email, phone, password },
  });
  return data;
}

export async function login({ email, password }) {
  const { data } = await request("/api/auth/login", {
    method: "POST",
    body: { email, password },
  });
  return data;
}

export async function logout() {
  await request("/api/auth/logout", { method: "POST" });
}

export async function me({ signal } = {}) {
  const { data } = await request("/api/auth/me", { signal });
  return data;
}

export async function updateProfile({ name, phone }) {
  const { data } = await request("/api/auth/me", { method: "PATCH", body: { name, phone } });
  return data;
}

export async function changePassword({ currentPassword, newPassword }) {
  await request("/api/auth/me/password", {
    method: "PUT",
    body: { currentPassword, newPassword },
  });
}
