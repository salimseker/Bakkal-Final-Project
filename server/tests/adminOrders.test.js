// GET /api/admin/orders, GET /api/admin/orders/:id and PATCH /api/admin/orders/:id/status.

import request from "supertest";
import { beforeEach, describe, expect, test } from "vitest";
import { addCategory, addProduct, createAdminFixture } from "./helpers/adminFixture.js";

const STATUSES = ["received", "preparing", "on_the_way", "delivered", "cancelled"];
const ALLOWED = [
  ["received", "preparing"],
  ["received", "cancelled"],
  ["preparing", "on_the_way"],
  ["preparing", "cancelled"],
  ["on_the_way", "delivered"],
];
const isAllowed = (from, to) => ALLOWED.some(([a, b]) => a === from && b === to);
const FORBIDDEN = STATUSES.flatMap((from) => STATUSES.map((to) => [from, to])).filter(
  ([from, to]) => !isAllowed(from, to),
);

let fixture;
let admin;
let customer;
let addressId;
let milk; // 4 250 each, stock 30
let bread; // 1 000 each, stock 5

const userByEmail = (email) => fixture.db.prepare("SELECT id, name FROM users WHERE email = ?").get(email);
const stockOf = (id) => fixture.db.prepare("SELECT stock FROM products WHERE id = ?").get(id).stock;
const statusOf = (id) => fixture.db.prepare("SELECT status FROM orders WHERE id = ?").get(id).status;
const historyCount = (id) =>
  fixture.db.prepare("SELECT COUNT(*) AS n FROM order_status_history WHERE order_id = ?").get(id).n;
const setStatus = (id, status) => fixture.db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, id);

async function placeOrder(items = [{ productId: milk, quantity: 4 }]) {
  const response = await customer
    .post("/api/orders")
    .send({ items, addressId, paymentMethod: "cash" })
    .expect(201);
  return response.body.data;
}

const changeStatus = (id, status) => admin.patch(`/api/admin/orders/${id}/status`).send({ status });

beforeEach(async () => {
  fixture = createAdminFixture();
  admin = await fixture.loginAdmin();
  customer = await fixture.loginCustomer();
  addressId = Number(
    fixture.db
      .prepare(
        `INSERT INTO addresses (user_id, title, city, district, full_address, is_default)
         VALUES (?, 'Home', 'İstanbul', 'Kadıköy', 'Moda Cad. No: 12 D: 4', 1)`,
      )
      .run(userByEmail("customer@test.local").id).lastInsertRowid,
  );

  const category = addCategory(fixture.db, "Admin Order Tests");
  milk = addProduct(fixture.db, category, { name: "Milk", price: 4250, stock: 30 });
  bread = addProduct(fixture.db, category, { name: "Bread", price: 1000, stock: 5 });
});

describe("access control", () => {
  test.each([
    ["get", "/api/admin/orders"],
    ["get", "/api/admin/orders/1"],
    ["patch", "/api/admin/orders/1/status"],
  ])("%s %s: 401 without login, 403 for a customer", async (method, path) => {
    const anonymous = await request(fixture.app)[method](path);
    const asCustomer = await customer[method](path);

    expect(anonymous.status).toBe(401);
    expect(asCustomer.status).toBe(403);
  });
});

describe("GET /api/admin/orders", () => {
  test("is empty with every status counted as 0", async () => {
    const response = await admin.get("/api/admin/orders");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [],
      meta: {
        page: 1,
        limit: 12,
        total: 0,
        totalPages: 0,
        statusCounts: { received: 0, preparing: 0, on_the_way: 0, delivered: 0, cancelled: 0 },
      },
    });
  });

  test("returns summaries with the customer, newest first", async () => {
    const first = await placeOrder();
    const second = await placeOrder([{ productId: bread, quantity: 5 }, { productId: milk, quantity: 3 }]);
    const { id, name } = userByEmail("customer@test.local");

    const response = await admin.get("/api/admin/orders");

    expect(response.body.data.map((order) => order.id)).toEqual([second.id, first.id]);
    expect(response.body.data[0]).toEqual({
      id: second.id,
      status: "received",
      itemCount: 8,
      total: second.total,
      createdAt: second.createdAt,
      customer: { id, name },
    });
  });

  test("filters by status, while statusCounts still counts everything", async () => {
    for (const status of ["received", "preparing", "preparing"]) {
      const order = await placeOrder();
      setStatus(order.id, status);
    }

    const response = await admin.get("/api/admin/orders?status=preparing");

    expect(response.body.data.map((order) => order.status)).toEqual(["preparing", "preparing"]);
    expect(response.body.meta.total).toBe(2);
    expect(response.body.meta.statusCounts).toEqual({
      received: 1,
      preparing: 2,
      on_the_way: 0,
      delivered: 0,
      cancelled: 0,
    });
  });

  test("q finds the order with that number", async () => {
    await placeOrder();
    const second = await placeOrder();

    const found = await admin.get(`/api/admin/orders?q=${second.id}`);
    const missing = await admin.get("/api/admin/orders?q=999999");

    expect(found.body.data.map((order) => order.id)).toEqual([second.id]);
    expect(missing.body.data).toEqual([]);
  });

  test("pages through the list", async () => {
    for (let i = 0; i < 3; i += 1) await placeOrder();

    const response = await admin.get("/api/admin/orders?page=2&limit=2");

    expect(response.body.data).toHaveLength(1);
    expect(response.body.meta).toMatchObject({ page: 2, limit: 2, total: 3, totalPages: 2 });
  });

  test.each(["status=active", "q=abc", "q=0", "page=0", "limit=49"])("rejects ?%s with 400", async (query) => {
    const response = await admin.get(`/api/admin/orders?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/admin/orders/:id", () => {
  test("adds the customer and who changed each status", async () => {
    const order = await placeOrder();
    const buyer = userByEmail("customer@test.local");

    const response = await admin.get(`/api/admin/orders/${order.id}`);

    expect(response.status).toBe(200);
    expect(response.body.data.customer).toEqual({
      id: buyer.id,
      name: buyer.name,
      email: "customer@test.local",
      phone: "05320000000",
    });
    expect(response.body.data.history).toEqual([
      { status: "received", changedAt: expect.any(String), changedBy: { id: buyer.id, name: buyer.name } },
    ]);
    expect(response.body.data.items).toEqual(order.items);
  });

  test.each([
    ["received", true],
    ["preparing", true],
    ["on_the_way", false],
    ["delivered", false],
    ["cancelled", false],
  ])("canCancel for a %s order is %s", async (status, expected) => {
    const order = await placeOrder();
    setStatus(order.id, status);

    const response = await admin.get(`/api/admin/orders/${order.id}`);

    expect(response.body.data.canCancel).toBe(expected);
  });

  test("a missing order is 404", async () => {
    const response = await admin.get("/api/admin/orders/999999");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });
});

describe("PATCH /api/admin/orders/:id/status", () => {
  test.each(ALLOWED)("allows %s -> %s and records the admin", async (from, to) => {
    const order = await placeOrder();
    setStatus(order.id, from);
    const { id, name } = userByEmail("admin@test.local");

    const response = await changeStatus(order.id, to);

    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe(to);
    expect(response.body.data.history.at(-1)).toEqual({
      status: to,
      changedAt: expect.any(String),
      changedBy: { id, name },
    });
    expect(stockOf(milk)).toBe(to === "cancelled" ? 30 : 26);
  });

  test.each(FORBIDDEN)("forbids %s -> %s with 409 and changes nothing", async (from, to) => {
    const order = await placeOrder();
    setStatus(order.id, from);

    const response = await changeStatus(order.id, to);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("INVALID_STATUS_CHANGE");
    expect(statusOf(order.id)).toBe(from);
    expect(historyCount(order.id)).toBe(1);
    expect(stockOf(milk)).toBe(26);
  });

  test("walks an order from received to delivered", async () => {
    const order = await placeOrder();

    await changeStatus(order.id, "preparing").expect(200);
    await changeStatus(order.id, "on_the_way").expect(200);
    const response = await changeStatus(order.id, "delivered").expect(200);

    expect(response.body.data.history.map((entry) => entry.status)).toEqual([
      "received",
      "preparing",
      "on_the_way",
      "delivered",
    ]);
  });

  test("cancelling returns the stock of every item, only once", async () => {
    const order = await placeOrder([{ productId: milk, quantity: 4 }, { productId: bread, quantity: 5 }]);

    await changeStatus(order.id, "cancelled").expect(200);
    await changeStatus(order.id, "cancelled").expect(409);

    expect([stockOf(milk), stockOf(bread)]).toEqual([30, 5]);
  });

  test("rolls everything back when a step fails", async () => {
    const order = await placeOrder();
    fixture.db.exec(
      `CREATE TRIGGER fail_history BEFORE INSERT ON order_status_history
       BEGIN SELECT RAISE(ABORT, 'boom'); END`,
    );

    const response = await changeStatus(order.id, "cancelled");

    expect(response.status).toBe(500);
    expect(statusOf(order.id)).toBe("received");
    expect(stockOf(milk)).toBe(26);
  });

  test("a missing order is 404", async () => {
    const response = await changeStatus(999999, "preparing");

    expect(response.status).toBe(404);
  });

  test.each([{}, { status: "shipped" }, { status: 2 }])("rejects the body %j with 400", async (body) => {
    const order = await placeOrder();

    const response = await admin.patch(`/api/admin/orders/${order.id}/status`).send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
