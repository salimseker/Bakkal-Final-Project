// Rebuilds the database with demo data: `npm run seed`.
// Deletes the existing database file first, so running it twice gives the same result.

import { rmSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import config from "../config.js";
import { createDatabase } from "./connection.js";
import {
  ADDRESSES,
  ADMIN_PASSWORD,
  CATEGORIES,
  CUSTOMER_PASSWORD,
  PRODUCTS,
  USERS,
  buildCoupons,
} from "./seedData.js";
import { insertSampleOrders } from "./seedOrders.js";

const BCRYPT_COST = 12;
const ADMIN_EMAIL = USERS.find((user) => user.role === "admin").email;
const SQLITE_SIDE_FILES = ["-wal", "-shm"];

function insertUsers(db, bcryptCost) {
  const insert = db.prepare(
    "INSERT INTO users (name, email, password_hash, phone, role) VALUES (?, ?, ?, ?, ?)",
  );
  const idsByEmail = new Map();
  for (const user of USERS) {
    const password = user.role === "admin" ? ADMIN_PASSWORD : CUSTOMER_PASSWORD;
    const hash = bcrypt.hashSync(password, bcryptCost);
    const { lastInsertRowid } = insert.run(user.name, user.email, hash, user.phone, user.role);
    idsByEmail.set(user.email, Number(lastInsertRowid));
  }
  return idsByEmail;
}

function insertAddresses(db, userIds) {
  const insert = db.prepare(
    `INSERT INTO addresses (user_id, title, city, district, full_address, is_default)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const [email, addresses] of Object.entries(ADDRESSES)) {
    for (const a of addresses) {
      insert.run(userIds.get(email), a.title, a.city, a.district, a.fullAddress, a.isDefault ? 1 : 0);
    }
  }
}

function insertCategories(db) {
  const insert = db.prepare("INSERT INTO categories (name, slug, icon) VALUES (?, ?, ?)");
  const idsBySlug = new Map();
  for (const c of CATEGORIES) {
    const { lastInsertRowid } = insert.run(c.name, c.slug, c.icon);
    idsBySlug.set(c.slug, Number(lastInsertRowid));
  }
  return idsBySlug;
}

function insertProducts(db, categoryIds) {
  const insert = db.prepare(
    `INSERT INTO products
       (category_id, name, brand, description, unit, price, discount_price, stock, is_active,
        image_url, barcode)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const p of PRODUCTS) {
    insert.run(
      categoryIds.get(p.category),
      p.name,
      p.brand ?? null,
      p.description ?? null,
      p.unit,
      p.price,
      p.discountPrice ?? null,
      p.stock,
      p.isActive === false ? 0 : 1,
      p.imageUrl ?? null,
      p.barcode ?? null,
    );
  }
}

function insertCoupons(db, now) {
  const insert = db.prepare(
    "INSERT INTO coupons (code, type, value, min_order, expires_at) VALUES (?, ?, ?, ?, ?)",
  );
  for (const c of buildCoupons(now)) {
    insert.run(c.code, c.type, c.value, c.minOrder, c.expiresAt);
  }
}

/**
 * Fills an already-created (empty) database with the demo data.
 * Runs in one transaction: either everything is inserted or nothing is.
 * Tests pass a low bcryptCost, because the real cost (12) makes hashing slow.
 * Returns the number of rows per table, handy for logging and tests.
 */
export function seedDatabase(db, now = new Date(), { bcryptCost = BCRYPT_COST } = {}) {
  db.transaction(() => {
    const userIds = insertUsers(db, bcryptCost);
    insertAddresses(db, userIds);
    const categoryIds = insertCategories(db);
    insertProducts(db, categoryIds);
    insertCoupons(db, now);
    insertSampleOrders(db, { adminId: userIds.get(ADMIN_EMAIL), now });
  })();

  return {
    users: db.prepare("SELECT COUNT(*) AS n FROM users").get().n,
    addresses: db.prepare("SELECT COUNT(*) AS n FROM addresses").get().n,
    categories: db.prepare("SELECT COUNT(*) AS n FROM categories").get().n,
    products: db.prepare("SELECT COUNT(*) AS n FROM products").get().n,
    coupons: db.prepare("SELECT COUNT(*) AS n FROM coupons").get().n,
    orders: db.prepare("SELECT COUNT(*) AS n FROM orders").get().n,
  };
}

function removeDatabaseFiles(file) {
  for (const suffix of ["", ...SQLITE_SIDE_FILES]) {
    rmSync(`${file}${suffix}`, { force: true });
  }
}

function main() {
  const file = resolve(config.dbFile);
  removeDatabaseFiles(file);

  const db = createDatabase(file);
  const counts = seedDatabase(db);
  db.close();

  console.log(`Database created at ${file}`);
  console.table(counts);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
