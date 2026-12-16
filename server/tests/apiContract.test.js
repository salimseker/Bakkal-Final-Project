// Every endpoint of the API contract (API.md) must exist. An unknown route is answered by the
// "No route for ..." 404; a real route answers something else (401, 403, 400, 200 ...).

import request from "supertest";
import { describe, expect, test } from "vitest";
import { createAdminFixture } from "./helpers/adminFixture.js";

const ENDPOINTS = [
  "GET /api/health",
  // Authentication and profile
  "POST /api/auth/register",
  "POST /api/auth/login",
  "POST /api/auth/logout",
  "GET /api/auth/me",
  "PATCH /api/auth/me",
  "PUT /api/auth/me/password",
  // Catalog and cart
  "GET /api/categories",
  "GET /api/products",
  "GET /api/products/:id",
  "POST /api/cart/validate",
  // Customer
  "GET /api/favorites",
  "PUT /api/favorites/:productId",
  "DELETE /api/favorites/:productId",
  "GET /api/addresses",
  "POST /api/addresses",
  "PUT /api/addresses/:id",
  "DELETE /api/addresses/:id",
  "POST /api/coupons/validate",
  "POST /api/orders",
  "GET /api/orders",
  "GET /api/orders/:id",
  "POST /api/orders/:id/cancel",
  // Admin
  "GET /api/admin/stats/summary",
  "GET /api/admin/stats/revenue",
  "GET /api/admin/stats/top-products",
  "GET /api/admin/products",
  "GET /api/admin/products/:id",
  "POST /api/admin/products",
  "PUT /api/admin/products/:id",
  "PATCH /api/admin/products/:id",
  "DELETE /api/admin/products/:id",
  "GET /api/admin/barcode/:code",
  "POST /api/admin/categories",
  "PUT /api/admin/categories/:id",
  "DELETE /api/admin/categories/:id",
  "GET /api/admin/orders",
  "GET /api/admin/orders/:id",
  "PATCH /api/admin/orders/:id/status",
  "GET /api/admin/coupons",
  "POST /api/admin/coupons",
  "PUT /api/admin/coupons/:id",
];

const NO_ROUTE = /^No route for /;
const fixture = createAdminFixture();

function toRequest(endpoint) {
  const [method, template] = endpoint.split(" ");
  const path = template.replace(":code", "12345678").replace(/:\w+/g, "1");
  return { method: method.toLowerCase(), path };
}

describe("API contract: every endpoint exists", () => {
  test.each(ENDPOINTS)("%s", async (endpoint) => {
    const { method, path } = toRequest(endpoint);

    // Logged in as an admin, so no route is hidden behind a 401/403 for the wrong reason.
    const admin = await fixture.loginAdmin();
    const response = await admin[method](path).send({});

    expect(response.body?.error?.message ?? "").not.toMatch(NO_ROUTE);
  });

  test("the list covers all 42 endpoints of the contract", () => {
    expect(new Set(ENDPOINTS).size).toBe(ENDPOINTS.length);
    expect(ENDPOINTS).toHaveLength(42);
  });

  test("an invented endpoint is a 404 from the same check (the check can fail)", async () => {
    const response = await request(fixture.app).get("/api/products/1/invoice");

    expect(response.body.error.message).toMatch(NO_ROUTE);
  });
});
