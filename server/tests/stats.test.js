// /api/admin/stats/*, with the clock fixed at 12:00 on 14 December 2026 in Turkey.

import request from "supertest";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { dayRange } from "../src/services/statsService.js";
import { addCategory, addProduct, createAdminFixture } from "./helpers/adminFixture.js";

const NOW = new Date("2026-12-14T09:00:00.000Z");

let fixture;
let admin;
let userId;
let categoryId;
let milk;
let bread;

// An order inserted directly, so its date and status can be chosen.
function addOrder({ createdAt, total = 10000, status = "delivered", items = [] }) {
  const orderId = Number(
    fixture.db
      .prepare(
        `INSERT INTO orders (user_id, status, payment_method, address_snapshot, subtotal, discount,
                             delivery_fee, total, created_at)
         VALUES (?, ?, 'cash', '{}', ?, 0, 0, ?, ?)`,
      )
      .run(userId, status, total, total, createdAt).lastInsertRowid,
  );
  for (const [productId, quantity] of items) {
    fixture.db
      .prepare(
        `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
         VALUES (?, ?, 'Name at order time', 100, ?, ?)`,
      )
      .run(orderId, productId, quantity, quantity * 100);
  }
  return orderId;
}

const get = (path) => admin.get(`/api/admin/stats/${path}`);

beforeEach(async () => {
  // Only the date is faked; real timers keep HTTP working.
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  fixture = createAdminFixture();
  admin = await fixture.loginAdmin();
  userId = fixture.db.prepare("SELECT id FROM users WHERE email = 'customer@test.local'").get().id;
  categoryId = addCategory(fixture.db, "Stats Tests");
  milk = addProduct(fixture.db, categoryId, { name: "Milk", stock: 50 });
  bread = addProduct(fixture.db, categoryId, { name: "Bread", stock: 50 });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("dayRange", () => {
  test("lists the Turkish dates and the matching UTC range", () => {
    expect(dayRange(3, NOW)).toEqual({
      dates: ["2026-12-12", "2026-12-13", "2026-12-14"],
      from: "2026-12-11T21:00:00.000Z",
      to: "2026-12-14T21:00:00.000Z",
    });
  });

  test("after 21:00 UTC it is already the next day in Turkey", () => {
    expect(dayRange(1, new Date("2026-12-31T21:00:00.000Z")).dates).toEqual(["2027-01-01"]);
    expect(dayRange(1, new Date("2026-12-31T20:59:59.999Z")).dates).toEqual(["2026-12-31"]);
  });
});

describe("access control", () => {
  test.each(["summary", "revenue", "top-products"])("%s: 401 without login, 403 for a customer", async (path) => {
    const anonymous = await request(fixture.app).get(`/api/admin/stats/${path}`);
    const customer = await fixture.loginCustomer();
    const asCustomer = await customer.get(`/api/admin/stats/${path}`);

    expect(anonymous.status).toBe(401);
    expect(asCustomer.status).toBe(403);
  });
});

describe("GET /api/admin/stats/summary", () => {
  test("is all zero for an empty shop", async () => {
    const response = await get("summary");

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ todayRevenue: 0, todayOrders: 0, waitingOrders: 0, lowStockProducts: 0 });
  });

  test("counts only today's orders (Turkey time), without cancelled ones", async () => {
    addOrder({ createdAt: "2026-12-13T21:00:00.000Z", total: 1000 }); // 00:00 today
    addOrder({ createdAt: "2026-12-14T08:00:00.000Z", total: 2000 });
    addOrder({ createdAt: "2026-12-13T20:59:59.999Z", total: 4000 }); // yesterday
    addOrder({ createdAt: "2026-12-14T08:30:00.000Z", total: 8000, status: "cancelled" });

    const response = await get("summary");

    expect(response.body.data).toMatchObject({ todayRevenue: 3000, todayOrders: 2 });
  });

  test("waitingOrders is received + preparing, whatever the date", async () => {
    for (const status of ["received", "preparing", "preparing", "on_the_way", "delivered", "cancelled"]) {
      addOrder({ createdAt: "2026-11-01T10:00:00.000Z", status });
    }

    const response = await get("summary");

    expect(response.body.data.waitingOrders).toBe(3);
  });

  test("lowStockProducts counts active products at or under their limit", async () => {
    addProduct(fixture.db, categoryId, { name: "At limit", stock: 10, lowStockThreshold: 10 });
    addProduct(fixture.db, categoryId, { name: "Empty", stock: 0 });
    addProduct(fixture.db, categoryId, { name: "Above", stock: 11, lowStockThreshold: 10 });
    addProduct(fixture.db, categoryId, { name: "Hidden", stock: 0, isActive: 0 });

    const response = await get("summary");

    expect(response.body.data.lowStockProducts).toBe(2);
  });
});

describe("GET /api/admin/stats/revenue", () => {
  test("gives 7 days by default, oldest first, with zeros", async () => {
    const response = await get("revenue");

    expect(response.body.data.map((day) => day.date)).toEqual([
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
      "2026-12-14",
    ]);
    expect(response.body.data.every((day) => day.revenue === 0 && day.orders === 0)).toBe(true);
  });

  test("puts every order on its Turkish day and skips cancelled ones", async () => {
    addOrder({ createdAt: "2026-12-12T21:30:00.000Z", total: 1000 }); // 00:30 on the 13th
    addOrder({ createdAt: "2026-12-13T12:00:00.000Z", total: 2000 });
    addOrder({ createdAt: "2026-12-13T12:00:00.000Z", total: 9999, status: "cancelled" });
    addOrder({ createdAt: "2026-12-14T05:00:00.000Z", total: 500, status: "received" });
    addOrder({ createdAt: "2026-12-11T10:00:00.000Z", total: 7777 }); // before the window

    const response = await get("revenue?days=3");

    expect(response.body.data).toEqual([
      { date: "2026-12-12", revenue: 0, orders: 0 },
      { date: "2026-12-13", revenue: 3000, orders: 2 },
      { date: "2026-12-14", revenue: 500, orders: 1 },
    ]);
  });

  test.each(["days=0", "days=31", "days=abc", "days=1.5"])("rejects ?%s with 400", async (query) => {
    const response = await get(`revenue?${query}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/admin/stats/top-products", () => {
  test("adds up units, best seller first, with the current product name", async () => {
    addOrder({ createdAt: "2026-12-14T05:00:00.000Z", items: [[milk, 2], [bread, 5]] });
    addOrder({ createdAt: "2026-12-10T05:00:00.000Z", items: [[milk, 4]] });
    addOrder({ createdAt: "2026-12-14T05:00:00.000Z", status: "cancelled", items: [[bread, 50]] });
    addOrder({ createdAt: "2026-12-01T05:00:00.000Z", items: [[bread, 50]] }); // too old

    const response = await get("top-products");

    expect(response.body.data).toEqual([
      { productId: milk, name: "Milk", unitsSold: 6 },
      { productId: bread, name: "Bread", unitsSold: 5 },
    ]);
  });

  test("returns 5 products by default and respects limit", async () => {
    const items = Array.from({ length: 7 }, (_, index) => [
      addProduct(fixture.db, categoryId, { name: `Item ${index}` }),
      index + 1,
    ]);
    addOrder({ createdAt: "2026-12-14T05:00:00.000Z", items });

    const byDefault = await get("top-products");
    const two = await get("top-products?limit=2");

    expect(byDefault.body.data).toHaveLength(5);
    expect(two.body.data.map((product) => product.unitsSold)).toEqual([7, 6]);
  });

  test.each(["limit=0", "limit=11", "days=31"])("rejects ?%s with 400", async (query) => {
    const response = await get(`top-products?${query}`);

    expect(response.status).toBe(400);
  });
});
