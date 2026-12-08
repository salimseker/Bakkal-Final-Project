// GET /api/orders, GET /api/orders/:id and POST /api/orders/:id/cancel.

import request from "supertest";
import { beforeEach, describe, expect, test } from "vitest";
import { addCategory, addProduct, createAdminFixture } from "./helpers/adminFixture.js";

let fixture;
let customer;
let other;
let addressId;
let milk; // 4 250 each, stock 30
let bread; // 1 000 each, stock 5

const stockOf = (id) => fixture.db.prepare("SELECT stock FROM products WHERE id = ?").get(id).stock;
const statusOf = (id) => fixture.db.prepare("SELECT status FROM orders WHERE id = ?").get(id).status;
const historyOf = (id) =>
  fixture.db.prepare("SELECT status, changed_by FROM order_status_history WHERE order_id = ? ORDER BY id").all(id);

function addAddress(email) {
  return Number(
    fixture.db
      .prepare(
        `INSERT INTO addresses (user_id, title, city, district, full_address, is_default)
         VALUES ((SELECT id FROM users WHERE email = ?), 'Home', 'İstanbul', 'Kadıköy', 'Moda Cad. No: 12 D: 4', 1)`,
      )
      .run(email).lastInsertRowid,
  );
}

// Places a real order (stock goes down) and returns it.
async function placeOrder(items = [{ productId: milk, quantity: 4 }], agent = customer, address = addressId) {
  const response = await agent
    .post("/api/orders")
    .send({ items, addressId: address, paymentMethod: "cash" })
    .expect(201);
  return response.body.data;
}

const setStatus = (id, status) => fixture.db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, id);
const setCreatedAt = (id, createdAt) =>
  fixture.db.prepare("UPDATE orders SET created_at = ? WHERE id = ?").run(createdAt, id);

beforeEach(async () => {
  fixture = createAdminFixture();
  customer = await fixture.loginCustomer();
  other = await fixture.loginOtherCustomer();
  addressId = addAddress("customer@test.local");

  const category = addCategory(fixture.db, "History Tests");
  milk = addProduct(fixture.db, category, { name: "Milk", price: 4250, stock: 30 });
  bread = addProduct(fixture.db, category, { name: "Bread", price: 1000, stock: 5 });
});

describe("access control", () => {
  test.each([
    ["get", "/api/orders"],
    ["get", "/api/orders/1"],
    ["post", "/api/orders/1/cancel"],
  ])("%s %s: 401 without login, 403 for an admin", async (method, path) => {
    const anonymous = await request(fixture.app)[method](path);
    const admin = await fixture.loginAdmin();
    const asAdmin = await admin[method](path);

    expect(anonymous.status).toBe(401);
    expect(asAdmin.status).toBe(403);
  });
});

describe("GET /api/orders", () => {
  test("is empty for a customer without orders", async () => {
    const response = await customer.get("/api/orders");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: [], meta: { page: 1, limit: 12, total: 0, totalPages: 0 } });
  });

  test("returns summaries; itemCount counts units", async () => {
    const order = await placeOrder([
      { productId: milk, quantity: 4 },
      { productId: bread, quantity: 2 },
    ]);

    const response = await customer.get("/api/orders");

    expect(response.body.data).toEqual([
      { id: order.id, status: "received", itemCount: 6, total: order.total, createdAt: order.createdAt },
    ]);
  });

  test("lists the newest order first", async () => {
    const first = await placeOrder();
    const second = await placeOrder();
    setCreatedAt(first.id, "2026-12-05T10:00:00.000Z");
    setCreatedAt(second.id, "2026-12-01T10:00:00.000Z");

    const response = await customer.get("/api/orders");

    expect(response.body.data.map((order) => order.id)).toEqual([first.id, second.id]);
  });

  test.each([
    ["active", ["received", "preparing", "on_the_way"]],
    ["past", ["delivered", "cancelled"]],
  ])("status=%s shows only %j", async (group, expected) => {
    for (const status of ["received", "preparing", "on_the_way", "delivered", "cancelled"]) {
      const order = await placeOrder([{ productId: milk, quantity: 4 }]);
      setStatus(order.id, status);
    }

    const response = await customer.get(`/api/orders?status=${group}`);

    expect(response.body.data.map((order) => order.status).sort()).toEqual([...expected].sort());
    expect(response.body.meta.total).toBe(expected.length);
  });

  test("pages through the list", async () => {
    for (let i = 0; i < 3; i += 1) await placeOrder();

    const response = await customer.get("/api/orders?page=2&limit=2");

    expect(response.body.data).toHaveLength(1);
    expect(response.body.meta).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  test("never shows another customer's orders", async () => {
    await placeOrder();

    const response = await other.get("/api/orders");

    expect(response.body.data).toEqual([]);
    expect(response.body.meta.total).toBe(0);
  });

  test.each(["status=received", "page=0", "limit=49", "page=abc"])("rejects ?%s with 400", async (query) => {
    const response = await customer.get(`/api/orders?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/orders/:id", () => {
  test("returns the same Order object as when it was placed", async () => {
    const order = await placeOrder();

    const response = await customer.get(`/api/orders/${order.id}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(order);
  });

  test.each(["preparing", "on_the_way", "delivered", "cancelled"])("canCancel is false when %s", async (status) => {
    const order = await placeOrder();
    setStatus(order.id, status);

    const response = await customer.get(`/api/orders/${order.id}`);

    expect(response.body.data.canCancel).toBe(false);
  });

  test("another customer's order is 404, like a missing one", async () => {
    const order = await placeOrder();

    const foreign = await other.get(`/api/orders/${order.id}`);
    const missing = await other.get("/api/orders/999999");

    expect(foreign.status).toBe(404);
    expect(foreign.body).toEqual(missing.body);
  });

  test("an id that is not a number is 400", async () => {
    const response = await customer.get("/api/orders/abc");

    expect(response.status).toBe(400);
  });
});

describe("POST /api/orders/:id/cancel", () => {
  test("cancels a received order, returns the stock and records who did it", async () => {
    const order = await placeOrder([
      { productId: milk, quantity: 4 },
      { productId: bread, quantity: 2 },
    ]);
    expect([stockOf(milk), stockOf(bread)]).toEqual([26, 3]);

    const response = await customer.post(`/api/orders/${order.id}/cancel`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ status: "cancelled", canCancel: false });
    expect(response.body.data.history.map((entry) => entry.status)).toEqual(["received", "cancelled"]);
    expect([stockOf(milk), stockOf(bread)]).toEqual([30, 5]);
    const userId = fixture.db.prepare("SELECT id FROM users WHERE email = 'customer@test.local'").get().id;
    expect(historyOf(order.id).at(-1)).toEqual({ status: "cancelled", changed_by: userId });
  });

  test("cancelling twice is 409 and the stock is returned only once", async () => {
    const order = await placeOrder();
    await customer.post(`/api/orders/${order.id}/cancel`).expect(200);

    const response = await customer.post(`/api/orders/${order.id}/cancel`);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_STATUS_CHANGE");
    expect(stockOf(milk)).toBe(30);
    expect(historyOf(order.id)).toHaveLength(2);
  });

  test.each(["preparing", "on_the_way", "delivered"])("is 409 when the order is %s", async (status) => {
    const order = await placeOrder();
    setStatus(order.id, status);

    const response = await customer.post(`/api/orders/${order.id}/cancel`);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_STATUS_CHANGE");
    expect(statusOf(order.id)).toBe(status);
    expect(stockOf(milk)).toBe(26);
  });

  test("another customer's order is 404 and stays untouched", async () => {
    const order = await placeOrder();

    const response = await other.post(`/api/orders/${order.id}/cancel`);

    expect(response.status).toBe(404);
    expect(statusOf(order.id)).toBe("received");
    expect(stockOf(milk)).toBe(26);
  });

  test("rolls everything back when a step fails", async () => {
    const order = await placeOrder();
    fixture.db.exec(
      `CREATE TRIGGER fail_history BEFORE INSERT ON order_status_history
       BEGIN SELECT RAISE(ABORT, 'boom'); END`,
    );

    const response = await customer.post(`/api/orders/${order.id}/cancel`);

    expect(response.status).toBe(500);
    expect(statusOf(order.id)).toBe("received");
    expect(stockOf(milk)).toBe(26);
  });
});
