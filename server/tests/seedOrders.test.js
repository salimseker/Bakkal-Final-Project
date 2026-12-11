import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { IN_MEMORY, createDatabase } from "../src/db/connection.js";
import { seedDatabase } from "../src/db/seed.js";
import { createStatsRepo } from "../src/repositories/statsRepo.js";
import { createStatsService } from "../src/services/statsService.js";

const NOW = new Date("2026-12-14T09:00:00.000Z");
const FAST_SEED = { bcryptCost: 4 }; // the real cost makes hashing slow
const STATUSES = ["received", "preparing", "on_the_way", "delivered", "cancelled"];

let db;

const all = (sql, ...params) => db.prepare(sql).all(...params);

beforeEach(() => {
  // The statistics read the current date; keep it equal to the date the orders were made for.
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  db = createDatabase(IN_MEMORY);
  seedDatabase(db, NOW, FAST_SEED);
});

afterEach(() => {
  vi.useRealTimers();
});

describe("seeded sample orders", () => {
  test("there are 40, numbered from 1001", () => {
    const ids = all("SELECT id FROM orders ORDER BY id").map((row) => row.id);

    expect(ids).toHaveLength(40);
    expect(ids[0]).toBe(1001);
    expect(ids.at(-1)).toBe(1040);
  });

  test("they cover every status and the last 14 days, none in the future", () => {
    const statuses = new Set(all("SELECT DISTINCT status FROM orders").map((row) => row.status));
    const { oldest, newest } = db.prepare("SELECT MIN(created_at) AS oldest, MAX(created_at) AS newest FROM orders").get();

    expect([...statuses].sort()).toEqual([...STATUSES].sort());
    expect(new Date(oldest).getTime()).toBeGreaterThan(NOW.getTime() - 15 * 24 * 60 * 60 * 1000);
    expect(new Date(newest).getTime()).toBeLessThanOrEqual(NOW.getTime());
  });

  test("the numbers add up and follow the shop rules", () => {
    const orders = all("SELECT * FROM orders");
    const itemSum = db.prepare("SELECT COALESCE(SUM(line_total), 0) AS sum FROM order_items WHERE order_id = ?");

    for (const order of orders) {
      expect(itemSum.get(order.id).sum).toBe(order.subtotal);
      expect(order.subtotal).toBeGreaterThanOrEqual(15000);
      expect(order.total).toBe(order.subtotal - order.discount + order.delivery_fee);
      expect(order.delivery_fee).toBe(order.subtotal >= 40000 ? 0 : 2990);
      expect(order.coupon_code === null).toBe(order.discount === 0);
      expect(JSON.parse(order.address_snapshot)).toHaveProperty("fullAddress");
    }
  });

  test("each order has a history from received to its current status", () => {
    const history = db.prepare(
      "SELECT status, changed_by, changed_at FROM order_status_history WHERE order_id = ? ORDER BY id",
    );

    for (const order of all("SELECT * FROM orders")) {
      const steps = history.all(order.id);

      expect(steps[0].status).toBe("received");
      expect(steps[0].changed_by).toBe(order.user_id);
      expect(steps.at(-1).status).toBe(order.status);
      expect(steps.at(-1).changed_at).toBe(order.updated_at);
      expect(steps[0].changed_at).toBe(order.created_at);
      const times = steps.map((step) => step.changed_at);
      expect(times).toEqual([...times].sort());
      expect(times.at(-1) <= NOW.toISOString()).toBe(true);
    }
  });

  test("seeding twice gives the same orders", () => {
    const again = createDatabase(IN_MEMORY);
    seedDatabase(again, NOW, FAST_SEED);

    const read = (database) => database.prepare("SELECT * FROM orders ORDER BY id").all();
    expect(read(again)).toEqual(read(db));
  });

  test("the next real order continues after the seeded ones", () => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO orders (user_id, payment_method, address_snapshot, subtotal, discount, delivery_fee, total)
         VALUES (2, 'cash', '{}', 20000, 0, 2990, 22990)`,
      )
      .run();

    expect(Number(lastInsertRowid)).toBe(1041);
  });

  test("the dashboard has numbers to show", () => {
    const stats = createStatsService({ statsRepo: createStatsRepo(db) });

    const revenue = stats.revenue(14);

    expect(revenue).toHaveLength(14);
    expect(revenue.filter((day) => day.orders > 0).length).toBeGreaterThanOrEqual(12);
    expect(stats.topProducts({ days: 14, limit: 5 })).toHaveLength(5);
    expect(stats.summary().waitingOrders).toBeGreaterThan(0);
  });
});
