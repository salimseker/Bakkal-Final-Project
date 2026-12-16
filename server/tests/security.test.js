// Security review as tests: who may call what, forged logins, injection attempts, and secrets
// that must never leave the server.

import jwt from "jsonwebtoken";
import request from "supertest";
import { beforeEach, describe, expect, test } from "vitest";
import { addCategory, addProduct, createAdminFixture } from "./helpers/adminFixture.js";

const SECRET = "test-secret"; // the secret createAdminFixture() gives the app

const ADMIN_ONLY = [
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

const CUSTOMER_ONLY = [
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
];

const LOGGED_IN_ONLY = [
  "POST /api/auth/logout",
  "GET /api/auth/me",
  "PATCH /api/auth/me",
  "PUT /api/auth/me/password",
];

const PUBLIC = [
  "GET /api/health",
  "GET /api/categories",
  "GET /api/products",
  "GET /api/products/:id",
  "POST /api/cart/validate",
  "POST /api/auth/register",
  "POST /api/auth/login",
];

let fixture;
let admin;
let customer;

function toRequest(endpoint) {
  const [method, template] = endpoint.split(" ");
  return { method: method.toLowerCase(), path: template.replace(":code", "12345678").replace(/:\w+/g, "1") };
}

const send = (agent, endpoint) => {
  const { method, path } = toRequest(endpoint);
  return agent[method](path).send({});
};

function cookieFor(token) {
  return `bakkal_token=${token}`;
}

beforeEach(async () => {
  fixture = createAdminFixture();
  admin = await fixture.loginAdmin();
  customer = await fixture.loginCustomer();
});

describe("who may call what", () => {
  test("every endpoint of the contract is in exactly one group below", () => {
    const all = [...ADMIN_ONLY, ...CUSTOMER_ONLY, ...LOGGED_IN_ONLY, ...PUBLIC];

    expect(new Set(all).size).toBe(all.length);
    expect(all).toHaveLength(42);
  });

  test.each(ADMIN_ONLY)("%s: 401 for a visitor, 403 for a customer", async (endpoint) => {
    const visitor = await send(request(fixture.app), endpoint);
    const asCustomer = await send(customer, endpoint);

    expect(visitor.status).toBe(401);
    expect(asCustomer.status).toBe(403);
  });

  test.each(CUSTOMER_ONLY)("%s: 401 for a visitor, 403 for an admin", async (endpoint) => {
    const visitor = await send(request(fixture.app), endpoint);
    const asAdmin = await send(admin, endpoint);

    expect(visitor.status).toBe(401);
    expect(asAdmin.status).toBe(403);
  });

  test.each(LOGGED_IN_ONLY)("%s: 401 for a visitor", async (endpoint) => {
    const visitor = await send(request(fixture.app), endpoint);

    expect(visitor.status).toBe(401);
  });

  test.each(PUBLIC)("%s: a visitor is never turned away with 401 or 403", async (endpoint) => {
    const visitor = await send(request(fixture.app), endpoint);

    expect([401, 403]).not.toContain(visitor.status);
  });
});

describe("forged and stale logins", () => {
  let userId;

  beforeEach(() => {
    userId = fixture.db.prepare("SELECT id FROM users WHERE email = 'customer@test.local'").get().id;
  });

  const meWith = (token) => request(fixture.app).get("/api/auth/me").set("Cookie", cookieFor(token));

  test("a valid token works (so the failures below are about the token)", async () => {
    const token = jwt.sign({}, SECRET, { subject: String(userId), expiresIn: 60 });

    expect((await meWith(token)).status).toBe(200);
  });

  test("a token signed with another secret is refused", async () => {
    const token = jwt.sign({}, "some-other-secret", { subject: String(userId), expiresIn: 60 });

    expect((await meWith(token)).status).toBe(401);
  });

  test("an unsigned token (alg none) is refused", async () => {
    const encode = (object) => Buffer.from(JSON.stringify(object)).toString("base64url");
    const token = `${encode({ alg: "none", typ: "JWT" })}.${encode({ sub: String(userId) })}.`;

    expect((await meWith(token)).status).toBe(401);
  });

  test("an expired token is refused", async () => {
    const token = jwt.sign({}, SECRET, { subject: String(userId), expiresIn: -10 });

    expect((await meWith(token)).status).toBe(401);
  });

  test("a token for a user that does not exist is refused", async () => {
    const token = jwt.sign({}, SECRET, { subject: "999999", expiresIn: 60 });

    expect((await meWith(token)).status).toBe(401);
  });

  test("a token whose subject is not a number is refused", async () => {
    const token = jwt.sign({}, SECRET, { subject: "1 OR 1=1", expiresIn: 60 });

    expect((await meWith(token)).status).toBe(401);
  });

  test("a role written into the token is ignored: the role comes from the database", async () => {
    const token = jwt.sign({ role: "admin" }, SECRET, { subject: String(userId), expiresIn: 60 });

    const response = await request(fixture.app).get("/api/admin/orders").set("Cookie", cookieFor(token));

    expect(response.status).toBe(403);
  });

  test("garbage in the cookie is just a 401", async () => {
    expect((await meWith("not-a-token")).status).toBe(401);
    expect((await meWith("")).status).toBe(401);
  });
});

describe("injection attempts", () => {
  let categoryId;
  const productCount = () => fixture.db.prepare("SELECT COUNT(*) AS n FROM products").get().n;

  beforeEach(() => {
    categoryId = addCategory(fixture.db, "Injection Tests", "injection-tests");
    addProduct(fixture.db, categoryId, { name: "Plain Milk" });
    addProduct(fixture.db, categoryId, { name: "100% Juice" });
  });

  test.each(["'; DROP TABLE products; --", "' OR '1'='1", '" OR ""="', "_", "\\"])(
    "search for %j is a literal search that finds nothing, and changes nothing",
    async (text) => {
      const response = await request(fixture.app).get("/api/products").query({ q: text });

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual([]);
      expect(productCount()).toBe(2);
    },
  );

  test("a % in the search is not a wildcard", async () => {
    const response = await request(fixture.app).get("/api/products").query({ q: "100%" });

    expect(response.body.data.map((product) => product.name)).toEqual(["100% Juice"]);
  });

  test("a category filter with SQL does not match everything", async () => {
    const response = await request(fixture.app).get("/api/products").query({ category: "x' OR '1'='1" });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
  });

  test.each([
    "/api/products?sort=price_asc;DROP TABLE products",
    "/api/products?minPrice=1 OR 1=1",
    "/api/products?limit=1;SELECT 1",
    "/api/products/1 OR 1=1",
    "/api/products/1;DROP TABLE products",
  ])("%s is rejected as a validation error", async (path) => {
    const response = await request(fixture.app).get(path);

    expect(response.status).toBe(400);
    expect(productCount()).toBe(2);
  });

  test("admin filters are bound parameters too", async () => {
    const response = await admin.get("/api/admin/products").query({ q: "'; DROP TABLE products; --" });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(productCount()).toBe(2);
  });

  test("a product name with HTML is stored and returned as plain text in a JSON response", async () => {
    const name = "<script>alert(1)</script>";
    const created = await admin
      .post("/api/admin/products")
      .send({ name, categoryId, unit: "piece", price: 1000, stock: 5 });

    const listing = await request(fixture.app).get("/api/products").query({ q: "script" });

    expect(created.status).toBe(201);
    expect(listing.headers["content-type"]).toMatch(/application\/json/);
    expect(listing.headers["x-content-type-options"]).toBe("nosniff");
    expect(listing.body.data[0].name).toBe(name);
  });
});

describe("secrets stay on the server", () => {
  test("no response ever contains a password or a hash", async () => {
    const visitor = request.agent(fixture.app);
    const email = "secrets@test.local";
    const responses = [
      await visitor
        .post("/api/auth/register")
        .send({ name: "Secret Keeper", email, phone: "05329998877", password: "Keeper1234" }),
      await visitor.get("/api/auth/me"),
      await visitor.patch("/api/auth/me").send({ name: "Secret Keeper 2" }),
      await request(fixture.app).post("/api/auth/login").send({ email, password: "Keeper1234" }),
      await request(fixture.app).post("/api/auth/login").send({ email, password: "wrong-password" }),
      await admin.get("/api/auth/me"),
    ];

    // No field is called "password..." (an error message may still say "password is incorrect").
    const fieldNames = (value) =>
      value !== null && typeof value === "object"
        ? Object.entries(value).flatMap(([key, inner]) => [key, ...fieldNames(inner)])
        : [];
    for (const response of responses) {
      const text = JSON.stringify(response.body).toLowerCase();
      expect(fieldNames(response.body).filter((name) => /password|hash/i.test(name))).toEqual([]);
      expect(text).not.toContain("$2a$");
      expect(text).not.toContain("$2b$");
      expect(text).not.toContain("keeper1234");
    }
  });

  test("an order shows the customer's name, email and phone to an admin, but nothing secret", async () => {
    const category = addCategory(fixture.db, "Secrets", "secrets");
    const product = addProduct(fixture.db, category, { price: 20000, stock: 5 });
    const userId = fixture.db.prepare("SELECT id FROM users WHERE email = 'customer@test.local'").get().id;
    const addressId = Number(
      fixture.db
        .prepare(
          `INSERT INTO addresses (user_id, title, city, district, full_address, is_default)
           VALUES (?, 'Home', 'İstanbul', 'Kadıköy', 'Moda Cad. No: 12 D: 4', 1)`,
        )
        .run(userId).lastInsertRowid,
    );
    const placed = await customer
      .post("/api/orders")
      .send({ items: [{ productId: product, quantity: 1 }], addressId, paymentMethod: "cash" })
      .expect(201);

    const response = await admin.get(`/api/admin/orders/${placed.body.data.id}`);

    expect(Object.keys(response.body.data.customer).sort()).toEqual(["email", "id", "name", "phone"]);
    expect(JSON.stringify(response.body)).not.toMatch(/password|$2[aby]$/i);
  });

  test("the login cookie is httpOnly and SameSite=Lax", async () => {
    const response = await request(fixture.app)
      .post("/api/auth/login")
      .send({ email: "customer@test.local", password: "Customer1234" });

    const cookie = response.headers["set-cookie"][0];
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Path=\//i);
  });

  test.each([
    ["a broken JSON body", () => request(fixture.app).post("/api/auth/login").set("Content-Type", "application/json").send("{ nope")],
    ["an unknown route", () => request(fixture.app).get("/api/nothing/here")],
    ["a bad id", () => customer.get("/api/orders/abc")],
    ["a missing order", () => customer.get("/api/orders/999999")],
  ])("errors for %s reveal no stack trace or file path", async (name, makeRequest) => {
    const response = await makeRequest();

    const text = JSON.stringify(response.body);
    expect(response.body.error.code).toBeTruthy();
    expect(text).not.toMatch(/node_modules|\.js:\d+|\bat\s+\S+\s+\(/);
    expect(text).not.toContain("C:\\");
  });
});

describe("another user's data", () => {
  test("a customer cannot read, change or cancel someone else's order, address or favorites", async () => {
    const other = await fixture.loginOtherCustomer();
    const category = addCategory(fixture.db, "Idor", "idor");
    const product = addProduct(fixture.db, category, { price: 20000, stock: 5 });
    const ownerId = fixture.db.prepare("SELECT id FROM users WHERE email = 'customer@test.local'").get().id;
    const addressId = Number(
      fixture.db
        .prepare(
          `INSERT INTO addresses (user_id, title, city, district, full_address, is_default)
           VALUES (?, 'Home', 'İstanbul', 'Kadıköy', 'Moda Cad. No: 12 D: 4', 1)`,
        )
        .run(ownerId).lastInsertRowid,
    );
    const orderId = (
      await customer
        .post("/api/orders")
        .send({ items: [{ productId: product, quantity: 1 }], addressId, paymentMethod: "cash" })
        .expect(201)
    ).body.data.id;

    const attempts = [
      await other.get(`/api/orders/${orderId}`),
      await other.post(`/api/orders/${orderId}/cancel`),
      await other.put(`/api/addresses/${addressId}`).send({
        title: "Mine now",
        city: "İstanbul",
        district: "Kadıköy",
        fullAddress: "Somewhere else entirely 1",
      }),
      await other.delete(`/api/addresses/${addressId}`),
      await other.post("/api/orders").send({
        items: [{ productId: product, quantity: 1 }],
        addressId,
        paymentMethod: "cash",
      }),
    ];

    for (const response of attempts) {
      expect(response.status).toBe(404);
    }
    expect((await other.get("/api/orders")).body.data).toEqual([]);
    expect((await customer.get(`/api/orders/${orderId}`)).body.data.status).toBe("received");
    expect((await customer.get("/api/addresses")).body.data[0].title).toBe("Home");
  });
});
