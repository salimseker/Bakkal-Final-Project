// Shared test setup for the endpoints that need a login: an in-memory database with one admin
// and two customers, the app, and a way to get a logged-in Supertest agent for each of them.

import bcrypt from "bcryptjs";
import request from "supertest";
import { createApp } from "../../src/app.js";
import { IN_MEMORY, createDatabase } from "../../src/db/connection.js";

const TEST_BCRYPT_COST = 4;
const ADMIN = { email: "admin@test.local", password: "Admin1234" };
const CUSTOMER = { email: "customer@test.local", password: "Customer1234" };
const OTHER_CUSTOMER = { email: "other@test.local", password: "Other12345" };

function addUser(db, { email, password }, role) {
  db.prepare(
    "INSERT INTO users (name, email, password_hash, phone, role) VALUES (?, ?, ?, '05320000000', ?)",
  ).run(`Test ${role}`, email, bcrypt.hashSync(password, TEST_BCRYPT_COST), role);
}

export function createAdminFixture() {
  const db = createDatabase(IN_MEMORY);
  addUser(db, ADMIN, "admin");
  addUser(db, CUSTOMER, "customer");
  addUser(db, OTHER_CUSTOMER, "customer");

  const app = createApp({
    db,
    jwtSecret: "test-secret",
    bcryptCost: TEST_BCRYPT_COST,
    authRateLimit: { limit: 1000, windowMs: 60_000 },
  });

  async function loginAs({ email, password }) {
    const agent = request.agent(app);
    await agent.post("/api/auth/login").send({ email, password }).expect(200);
    return agent;
  }

  return {
    db,
    app,
    loginAdmin: () => loginAs(ADMIN),
    loginCustomer: () => loginAs(CUSTOMER),
    loginOtherCustomer: () => loginAs(OTHER_CUSTOMER),
  };
}

export function addCategory(db, name, slug = name.toLowerCase().replace(/\W+/g, "-")) {
  return Number(db.prepare("INSERT INTO categories (name, slug) VALUES (?, ?)").run(name, slug).lastInsertRowid);
}

export function addProduct(db, categoryId, fields = {}) {
  const row = {
    name: "Product",
    unit: "piece",
    price: 1000,
    discountPrice: null,
    stock: 20,
    lowStockThreshold: 10,
    isActive: 1,
    barcode: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    ...fields,
  };
  return Number(
    db
      .prepare(
        `INSERT INTO products (category_id, name, unit, price, discount_price, stock,
                               low_stock_threshold, is_active, barcode, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(categoryId, row.name, row.unit, row.price, row.discountPrice, row.stock,
        row.lowStockThreshold, row.isActive, row.barcode, row.createdAt).lastInsertRowid,
  );
}

/** Puts one product into an order, so it can no longer be deleted. */
export function addOrderFor(db, productId) {
  const customer = db.prepare("SELECT id FROM users WHERE email = 'customer@test.local'").get();
  const orderId = Number(
    db
      .prepare(
        `INSERT INTO orders (user_id, payment_method, address_snapshot, subtotal, discount,
                             delivery_fee, total)
         VALUES (?, 'cash', '{}', 1000, 0, 0, 1000)`,
      )
      .run(customer.id).lastInsertRowid,
  );
  db.prepare(
    `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
     VALUES (?, ?, 'Product', 1000, 1, 1000)`,
  ).run(orderId, productId);
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const inDays = (days) => new Date(Date.now() + days * DAY_MS).toISOString();

export function addCoupon(db, fields = {}) {
  const row = {
    code: "TESTCODE",
    type: "percent",
    value: 10,
    minOrder: 0,
    expiresAt: inDays(30),
    isActive: 1,
    ...fields,
  };
  return Number(
    db
      .prepare(
        `INSERT INTO coupons (code, type, value, min_order, expires_at, is_active)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(row.code, row.type, row.value, row.minOrder, row.expiresAt, row.isActive).lastInsertRowid,
  );
}
