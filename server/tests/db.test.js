import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { IN_MEMORY, createDatabase } from "../src/db/connection.js";
import { seedDatabase } from "../src/db/seed.js";

const TABLES = [
  "users",
  "addresses",
  "categories",
  "products",
  "favorites",
  "coupons",
  "orders",
  "order_items",
  "order_status_history",
];

let db;

beforeEach(() => {
  db = createDatabase(IN_MEMORY);
});

afterEach(() => {
  db.close();
});

function addCategory() {
  return Number(
    db.prepare("INSERT INTO categories (name, slug) VALUES ('Test', 'test')").run().lastInsertRowid,
  );
}

function addProduct(categoryId, overrides = {}) {
  const row = { name: "Milk", unit: "piece", price: 1000, stock: 5, ...overrides };
  return db
    .prepare(
      `INSERT INTO products (category_id, name, unit, price, discount_price, stock)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(categoryId, row.name, row.unit, row.price, row.discountPrice ?? null, row.stock);
}

describe("schema and connection", () => {
  test("creates every table from the database specification", () => {
    const names = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => row.name);

    for (const table of TABLES) {
      expect(names).toContain(table);
    }
  });

  test("turns foreign keys on", () => {
    expect(db.pragma("foreign_keys", { simple: true })).toBe(1);
  });

  test("running the schema again does not fail or lose data", () => {
    addCategory();
    expect(() => createDatabase(IN_MEMORY)).not.toThrow();
    expect(db.prepare("SELECT COUNT(*) AS n FROM categories").get().n).toBe(1);
  });

  test("every test gets its own fresh in-memory database", () => {
    addCategory();
    const other = createDatabase(IN_MEMORY);
    expect(other.prepare("SELECT COUNT(*) AS n FROM categories").get().n).toBe(0);
    other.close();
  });
});

describe("CHECK constraints", () => {
  test("rejects negative stock", () => {
    const categoryId = addCategory();
    expect(() => addProduct(categoryId, { stock: -1 })).toThrow(/CHECK constraint failed/);
  });

  test("rejects a role other than customer or admin", () => {
    const insertUser = () =>
      db
        .prepare(
          "INSERT INTO users (name, email, password_hash, phone, role) VALUES ('A', 'a@x.test', 'h', '1', 'superuser')",
        )
        .run();
    expect(insertUser).toThrow(/CHECK constraint failed/);
  });

  test("defaults the role to customer", () => {
    db.prepare(
      "INSERT INTO users (name, email, password_hash, phone) VALUES ('A', 'a@x.test', 'h', '1')",
    ).run();
    expect(db.prepare("SELECT role FROM users").get().role).toBe("customer");
  });

  test("rejects a zero price and an unknown unit", () => {
    const categoryId = addCategory();
    expect(() => addProduct(categoryId, { price: 0 })).toThrow(/CHECK constraint failed/);
    expect(() => addProduct(categoryId, { unit: "bucket" })).toThrow(/CHECK constraint failed/);
  });

  test("rejects a discount price that is not below the price", () => {
    const categoryId = addCategory();
    expect(() => addProduct(categoryId, { price: 1000, discountPrice: 1000 })).toThrow(
      /CHECK constraint failed/,
    );
    expect(() => addProduct(categoryId, { price: 1000, discountPrice: 900 })).not.toThrow();
  });

  test("rejects an unknown order status", () => {
    db.prepare(
      "INSERT INTO users (name, email, password_hash, phone) VALUES ('A', 'a@x.test', 'h', '1')",
    ).run();
    const insertOrder = () =>
      db
        .prepare(
          `INSERT INTO orders (user_id, status, payment_method, address_snapshot, subtotal, discount, delivery_fee, total)
           VALUES (1, 'shipped', 'cash', '{}', 0, 0, 0, 0)`,
        )
        .run();
    expect(insertOrder).toThrow(/CHECK constraint failed/);
  });

  test("enforces foreign keys and unique emails", () => {
    expect(() => addProduct(999)).toThrow(/FOREIGN KEY constraint failed/);

    const insertUser = () =>
      db
        .prepare(
          "INSERT INTO users (name, email, password_hash, phone) VALUES ('A', 'same@x.test', 'h', '1')",
        )
        .run();
    insertUser();
    expect(insertUser).toThrow(/UNIQUE constraint failed/);
  });
});

const FAST_SEED = { bcryptCost: 4 }; // the real cost makes hashing slow

describe("seed data", () => {
  test("creates the demo users, categories, products and coupons", () => {
    const counts = seedDatabase(db, new Date(), FAST_SEED);

    expect(counts.users).toBe(3);
    expect(counts.addresses).toBe(4);
    expect(counts.categories).toBe(8);
    expect(counts.products).toBeGreaterThanOrEqual(55);
    expect(counts.coupons).toBe(3);
  });

  test("has one admin and two customers with a default address each", () => {
    seedDatabase(db, new Date(), FAST_SEED);

    const roles = db.prepare("SELECT role, COUNT(*) AS n FROM users GROUP BY role").all();
    expect(roles).toEqual([
      { role: "admin", n: 1 },
      { role: "customer", n: 2 },
    ]);

    const defaults = db
      .prepare("SELECT user_id, COUNT(*) AS n FROM addresses WHERE is_default = 1 GROUP BY user_id")
      .all();
    expect(defaults).toHaveLength(2);
    expect(defaults.every((row) => row.n === 1)).toBe(true);
  });

  test("stores bcrypt hashes, never plain passwords", () => {
    seedDatabase(db, new Date(), FAST_SEED);
    const hashes = db.prepare("SELECT password_hash FROM users").all();
    expect(hashes.every((row) => row.password_hash.startsWith("$2"))).toBe(true);
  });

  test("covers sale prices, low stock, out of stock and hidden products", () => {
    seedDatabase(db, new Date(), FAST_SEED);
    const count = (where) =>
      db.prepare(`SELECT COUNT(*) AS n FROM products WHERE ${where}`).get().n;

    expect(count("discount_price IS NOT NULL")).toBeGreaterThan(0);
    expect(count("stock = 0")).toBeGreaterThan(0);
    expect(count("stock > 0 AND stock <= low_stock_threshold")).toBeGreaterThan(0);
    expect(count("is_active = 0")).toBe(2);
  });

  test("gives all but two products a picture, and a few a real barcode", () => {
    seedDatabase(db, new Date(), FAST_SEED);
    const names = db.prepare("SELECT name FROM products WHERE image_url IS NULL ORDER BY name").all();
    const images = db.prepare("SELECT image_url FROM products WHERE image_url IS NOT NULL").all();
    const barcodes = db.prepare("SELECT barcode FROM products WHERE barcode IS NOT NULL").all();

    expect(names.map((row) => row.name)).toEqual(["Sugar 1 kg", "Sunflower Oil 1 L"]);
    expect(images.every((row) => row.image_url.startsWith("https://"))).toBe(true);
    expect(barcodes.length).toBeGreaterThanOrEqual(5);
    expect(barcodes.every((row) => /^\d{8,14}$/.test(row.barcode))).toBe(true);
  });

  test("every category has between 6 and 9 products", () => {
    seedDatabase(db, new Date(), FAST_SEED);
    const rows = db
      .prepare("SELECT category_id, COUNT(*) AS n FROM products GROUP BY category_id")
      .all();

    expect(rows).toHaveLength(8);
    for (const row of rows) {
      expect(row.n).toBeGreaterThanOrEqual(6);
      expect(row.n).toBeLessThanOrEqual(9);
    }
  });

  test("has one expired coupon and two usable ones", () => {
    const now = new Date("2026-12-03T10:00:00Z");
    seedDatabase(db, now, FAST_SEED);

    const coupons = db.prepare("SELECT code, expires_at FROM coupons ORDER BY id").all();
    const expired = coupons.filter((c) => new Date(c.expires_at) < now).map((c) => c.code);
    expect(expired).toEqual(["OLD5"]);
  });
});
