import request from "supertest";
import { beforeAll, describe, expect, test } from "vitest";
import { addCategory, addOrderFor, addProduct, createAdminFixture } from "./helpers/adminFixture.js";

let fixture;
let admin;
let customer;
let dairy;
let bakery;

const validProduct = () => ({
  name: "Fresh Cream 200 ml",
  categoryId: dairy,
  unit: "ml",
  price: 3500,
  stock: 40,
});

const countProducts = () => fixture.db.prepare("SELECT COUNT(*) AS n FROM products").get().n;

beforeAll(async () => {
  fixture = createAdminFixture();
  admin = await fixture.loginAdmin();
  customer = await fixture.loginCustomer();
  dairy = addCategory(fixture.db, "Dairy");
  bakery = addCategory(fixture.db, "Bakery");
});

describe("access control", () => {
  const routes = [
    ["get", "/api/admin/products"],
    ["get", "/api/admin/products/1"],
    ["post", "/api/admin/products"],
    ["put", "/api/admin/products/1"],
    ["patch", "/api/admin/products/1"],
    ["delete", "/api/admin/products/1"],
  ];

  test.each(routes)("%s %s: a customer gets 403 FORBIDDEN", async (method, path) => {
    const response = await customer[method](path).send({});

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  test.each(routes)("%s %s: a visitor without login gets 401 UNAUTHORIZED", async (method, path) => {
    const response = await request(fixture.app)[method](path).send({});

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  test("a customer cannot create a product (nothing is saved)", async () => {
    const before = countProducts();
    await customer.post("/api/admin/products").send(validProduct()).expect(403);
    expect(countProducts()).toBe(before);
  });
});

describe("GET /api/admin/products", () => {
  let hiddenId;
  let outId;
  let lowId;

  beforeAll(() => {
    const db = fixture.db;
    const list = addCategory(db, "List Tests");
    addProduct(db, list, { name: "List Plain", createdAt: "2026-11-01T10:00:00.000Z" });
    hiddenId = addProduct(db, list, {
      name: "List Hidden",
      isActive: 0,
      createdAt: "2026-11-02T10:00:00.000Z",
    });
    outId = addProduct(db, list, { name: "List Out", stock: 0, createdAt: "2026-11-03T10:00:00.000Z" });
    lowId = addProduct(db, list, { name: "List Low", stock: 4, createdAt: "2026-11-04T10:00:00.000Z" });
  });

  const listIds = (response) => response.body.data.map((product) => product.id);

  test("includes hidden products and lists the newest first", async () => {
    const response = await admin.get("/api/admin/products?q=list&limit=48");

    expect(response.status).toBe(200);
    expect(response.body.data.map((p) => p.name)).toEqual(["List Low", "List Out", "List Hidden", "List Plain"]);
    expect(response.body.data.find((p) => p.id === hiddenId).isActive).toBe(false);
    expect(response.body.meta).toEqual({ page: 1, limit: 48, total: 4, totalPages: 1 });
  });

  test("active=false shows only hidden, active=true only visible, active=all both", async () => {
    const hidden = await admin.get("/api/admin/products?q=list&active=false");
    const visible = await admin.get("/api/admin/products?q=list&active=true");
    const all = await admin.get("/api/admin/products?q=list&active=all");

    expect(listIds(hidden)).toEqual([hiddenId]);
    expect(visible.body.meta.total).toBe(3);
    expect(all.body.meta.total).toBe(4);
  });

  test("stock=out shows products with no stock", async () => {
    const response = await admin.get("/api/admin/products?q=list&stock=out");
    expect(listIds(response)).toEqual([outId]);
  });

  test("stock=low includes out-of-stock products, lowest stock first", async () => {
    const response = await admin.get("/api/admin/products?q=list&stock=low");
    expect(listIds(response)).toEqual([outId, lowId]);
  });

  test("category filters by category id", async () => {
    const response = await admin.get(`/api/admin/products?category=${bakery}`);
    expect(response.body.data).toEqual([]);
  });

  test("q searches name case-insensitively", async () => {
    const response = await admin.get("/api/admin/products?q=LIST%20HIDDEN");
    expect(listIds(response)).toEqual([hiddenId]);
  });

  test("paginates", async () => {
    const response = await admin.get("/api/admin/products?q=list&limit=3&page=2");

    expect(response.body.data).toHaveLength(1);
    expect(response.body.meta).toEqual({ page: 2, limit: 3, total: 4, totalPages: 2 });
  });

  test.each([
    "stock=lots",
    "active=maybe",
    "category=abc",
    "page=0",
    "limit=49",
  ])("%s gives 400 VALIDATION_ERROR", async (queryString) => {
    const response = await admin.get(`/api/admin/products?${queryString}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("GET /api/admin/products/:id", () => {
  test("returns a hidden product, which the public endpoint hides", async () => {
    const created = await admin
      .post("/api/admin/products")
      .send({ ...validProduct(), name: "Hidden One", isActive: false });
    const id = created.body.data.id;

    const response = await admin.get(`/api/admin/products/${id}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ id, name: "Hidden One", isActive: false });
    expect((await request(fixture.app).get(`/api/products/${id}`)).status).toBe(404);
  });

  test("has the same shape as the product in the admin list", async () => {
    const created = await admin.post("/api/admin/products").send({ ...validProduct(), name: "Same Shape" });
    const id = created.body.data.id;

    const single = await admin.get(`/api/admin/products/${id}`);
    const list = await admin.get("/api/admin/products").query({ q: "Same Shape" });

    expect(single.body.data).toEqual(list.body.data[0]);
  });

  test("a missing product is 404 NOT_FOUND", async () => {
    const response = await admin.get("/api/admin/products/999999");

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  test.each(["abc", "0", "-1", "1.5"])("the id %j is a 400 VALIDATION_ERROR", async (id) => {
    const response = await admin.get(`/api/admin/products/${id}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("POST /api/admin/products", () => {
  test("creates a product (201) with defaults for the optional fields", async () => {
    const response = await admin.post("/api/admin/products").send(validProduct());

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      name: "Fresh Cream 200 ml",
      unit: "ml",
      price: 3500,
      discountPrice: null,
      effectivePrice: 3500,
      stock: 40,
      lowStockThreshold: 10,
      stockStatus: "in_stock",
      isActive: true,
      barcode: null,
      brand: null,
      description: null,
      imageUrl: null,
      category: { id: dairy, name: "Dairy", slug: "dairy" },
    });
    expect(response.body.data.id).toEqual(expect.any(Number));
  });

  test("saves every optional field and trims text", async () => {
    const response = await admin.post("/api/admin/products").send({
      ...validProduct(),
      name: "  Full Product  ",
      barcode: "8690000000017",
      brand: "Example Dairy",
      description: "Rich and creamy.",
      imageUrl: "https://example.com/cream.jpg",
      discountPrice: 3000,
      lowStockThreshold: 5,
      isActive: false,
    });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      name: "Full Product",
      barcode: "8690000000017",
      brand: "Example Dairy",
      description: "Rich and creamy.",
      imageUrl: "https://example.com/cream.jpg",
      discountPrice: 3000,
      effectivePrice: 3000,
      lowStockThreshold: 5,
      isActive: false,
    });
  });

  test("the new product shows up in the public catalog only when it is active", async () => {
    const shown = await admin.post("/api/admin/products").send({ ...validProduct(), name: "Shown Item" });
    const hidden = await admin
      .post("/api/admin/products")
      .send({ ...validProduct(), name: "Hidden Item", isActive: false });

    await request(fixture.app).get(`/api/products/${shown.body.data.id}`).expect(200);
    await request(fixture.app).get(`/api/products/${hidden.body.data.id}`).expect(404);
  });

  test("empty text fields from a form are saved as no value", async () => {
    const response = await admin
      .post("/api/admin/products")
      .send({ ...validProduct(), name: "Blank Fields", barcode: "", brand: " ", description: "", imageUrl: "" });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ barcode: null, brand: null, description: null, imageUrl: null });
  });

  test("a barcode already used gives 409 BARCODE_TAKEN and saves nothing", async () => {
    await admin.post("/api/admin/products").send({ ...validProduct(), name: "First", barcode: "11112222" }).expect(201);
    const before = countProducts();

    const response = await admin
      .post("/api/admin/products")
      .send({ ...validProduct(), name: "Second", barcode: "11112222" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("BARCODE_TAKEN");
    expect(countProducts()).toBe(before);
  });

  test("an unknown category gives 400 on categoryId", async () => {
    const response = await admin.post("/api/admin/products").send({ ...validProduct(), categoryId: 99999 });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details[0].field).toBe("categoryId");
  });

  test.each([
    ["name too short", { name: "a" }, "name"],
    ["name too long", { name: "n".repeat(101) }, "name"],
    ["name missing", { name: undefined }, "name"],
    ["unit unknown", { unit: "bucket" }, "unit"],
    ["price zero", { price: 0 }, "price"],
    ["price over the limit", { price: 10_000_001 }, "price"],
    ["price with decimals", { price: 12.5 }, "price"],
    ["price as text", { price: "1000" }, "price"],
    ["discount equal to price", { discountPrice: 3500 }, "discountPrice"],
    ["discount above price", { discountPrice: 4000 }, "discountPrice"],
    ["discount zero", { discountPrice: 0 }, "discountPrice"],
    ["stock negative", { stock: -1 }, "stock"],
    ["stock over the limit", { stock: 100_001 }, "stock"],
    ["stock missing", { stock: undefined }, "stock"],
    ["low stock threshold too big", { lowStockThreshold: 1001 }, "lowStockThreshold"],
    ["barcode too short", { barcode: "1234567" }, "barcode"],
    ["barcode too long", { barcode: "123456789012345" }, "barcode"],
    ["barcode with letters", { barcode: "1234abcd5678" }, "barcode"],
    ["brand too long", { brand: "b".repeat(61) }, "brand"],
    ["description too long", { description: "d".repeat(2001) }, "description"],
    ["image URL not a URL", { imageUrl: "not a url" }, "imageUrl"],
    ["image URL with another protocol", { imageUrl: "javascript:alert(1)" }, "imageUrl"],
    ["image URL too long", { imageUrl: `https://example.com/${"a".repeat(500)}` }, "imageUrl"],
    ["isActive as text", { isActive: "yes" }, "isActive"],
  ])("%s gives 400 on %s", async (label, change, field) => {
    const before = countProducts();
    const response = await admin.post("/api/admin/products").send({ ...validProduct(), ...change });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details.map((detail) => detail.field)).toContain(field);
    expect(countProducts()).toBe(before);
  });

  test("a discount just under the price is allowed", async () => {
    const response = await admin
      .post("/api/admin/products")
      .send({ ...validProduct(), name: "Almost Same", discountPrice: 3499 });
    expect(response.status).toBe(201);
  });
});

describe("PUT /api/admin/products/:id", () => {
  test("replaces every field, including clearing optional ones", async () => {
    const created = await admin.post("/api/admin/products").send({
      ...validProduct(),
      name: "Old Name",
      brand: "Old Brand",
      discountPrice: 3000,
      barcode: "55556666",
    });
    const { id } = created.body.data;

    const response = await admin.put(`/api/admin/products/${id}`).send({
      name: "New Name",
      categoryId: bakery,
      unit: "kg",
      price: 5000,
      stock: 7,
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id,
      name: "New Name",
      unit: "kg",
      price: 5000,
      discountPrice: null,
      stock: 7,
      brand: null,
      barcode: null,
      isActive: true,
      category: { id: bakery },
    });
    expect(response.body.data.createdAt).toBe(created.body.data.createdAt);
  });

  test("keeping its own barcode is not a conflict", async () => {
    const created = await admin.post("/api/admin/products").send({ ...validProduct(), name: "Own Barcode", barcode: "77778888" });
    const { id } = created.body.data;

    const response = await admin.put(`/api/admin/products/${id}`).send({ ...validProduct(), name: "Own Barcode 2", barcode: "77778888" });

    expect(response.status).toBe(200);
    expect(response.body.data.barcode).toBe("77778888");
  });

  test("another product's barcode gives 409 BARCODE_TAKEN and changes nothing", async () => {
    await admin.post("/api/admin/products").send({ ...validProduct(), name: "Holder", barcode: "99990000" });
    const other = await admin.post("/api/admin/products").send({ ...validProduct(), name: "Other" });
    const { id } = other.body.data;

    const response = await admin.put(`/api/admin/products/${id}`).send({ ...validProduct(), name: "Renamed", barcode: "99990000" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("BARCODE_TAKEN");
    const stored = await admin.get("/api/admin/products?q=Other");
    expect(stored.body.data[0].name).toBe("Other");
  });

  test("a missing product gives 404", async () => {
    const response = await admin.put("/api/admin/products/999999").send(validProduct());

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  test("invalid data gives 400, an unknown category gives 400", async () => {
    const created = await admin.post("/api/admin/products").send({ ...validProduct(), name: "Valid Put" });
    const { id } = created.body.data;

    await admin.put(`/api/admin/products/${id}`).send({ ...validProduct(), price: -1 }).expect(400);
    await admin.put(`/api/admin/products/${id}`).send({ ...validProduct(), categoryId: 99999 }).expect(400);
  });

  test("a non-numeric id gives 400", async () => {
    await admin.put("/api/admin/products/abc").send(validProduct()).expect(400);
  });
});

describe("PATCH /api/admin/products/:id", () => {
  let id;

  beforeAll(async () => {
    const created = await admin.post("/api/admin/products").send({ ...validProduct(), name: "Patch Me", stock: 3 });
    id = created.body.data.id;
  });

  test("restocks without touching the other fields", async () => {
    const response = await admin.patch(`/api/admin/products/${id}`).send({ stock: 50 });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ id, stock: 50, isActive: true, name: "Patch Me", price: 3500 });
  });

  test("hides and shows a product", async () => {
    const hidden = await admin.patch(`/api/admin/products/${id}`).send({ isActive: false });
    expect(hidden.body.data.isActive).toBe(false);
    await request(fixture.app).get(`/api/products/${id}`).expect(404);

    const shown = await admin.patch(`/api/admin/products/${id}`).send({ isActive: true });
    expect(shown.body.data.isActive).toBe(true);
    await request(fixture.app).get(`/api/products/${id}`).expect(200);
  });

  test("stock 0 is allowed and the product becomes out of stock", async () => {
    const response = await admin.patch(`/api/admin/products/${id}`).send({ stock: 0 });

    expect(response.body.data.stock).toBe(0);
    expect(response.body.data.stockStatus).toBe("out");
  });

  test("the contract only allows stock and isActive: other fields are ignored", async () => {
    const response = await admin.patch(`/api/admin/products/${id}`).send({ stock: 9, price: 1 });

    expect(response.status).toBe(200);
    expect(response.body.data.price).toBe(3500);
  });

  test.each([
    ["an empty body", {}],
    ["only unknown fields", { price: 100 }],
    ["negative stock", { stock: -5 }],
    ["decimal stock", { stock: 1.5 }],
    ["stock over the limit", { stock: 100_001 }],
    ["isActive as text", { isActive: "false" }],
  ])("%s gives 400 VALIDATION_ERROR", async (label, body) => {
    const response = await admin.patch(`/api/admin/products/${id}`).send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  test("a missing product gives 404", async () => {
    await admin.patch("/api/admin/products/999999").send({ stock: 1 }).expect(404);
  });
});

describe("DELETE /api/admin/products/:id", () => {
  test("deletes a product that was never ordered (204), then it is gone", async () => {
    const created = await admin.post("/api/admin/products").send({ ...validProduct(), name: "Delete Me" });
    const { id } = created.body.data;

    const response = await admin.delete(`/api/admin/products/${id}`);

    expect(response.status).toBe(204);
    expect(response.text).toBe("");
    await admin.delete(`/api/admin/products/${id}`).expect(404);
  });

  test("removes the product from favorites too", async () => {
    const created = await admin.post("/api/admin/products").send({ ...validProduct(), name: "Favorite Gone" });
    const { id } = created.body.data;
    const user = fixture.db.prepare("SELECT id FROM users WHERE email = 'customer@test.local'").get();
    fixture.db.prepare("INSERT INTO favorites (user_id, product_id) VALUES (?, ?)").run(user.id, id);

    await admin.delete(`/api/admin/products/${id}`).expect(204);

    expect(fixture.db.prepare("SELECT COUNT(*) AS n FROM favorites WHERE product_id = ?").get(id).n).toBe(0);
  });

  test("a product that appears in an order gives 409 PRODUCT_HAS_ORDERS and stays", async () => {
    const created = await admin.post("/api/admin/products").send({ ...validProduct(), name: "Ordered Item" });
    const { id } = created.body.data;
    addOrderFor(fixture.db, id);

    const response = await admin.delete(`/api/admin/products/${id}`);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("PRODUCT_HAS_ORDERS");
    const stored = await admin.get("/api/admin/products?q=Ordered%20Item");
    expect(stored.body.data).toHaveLength(1);
  });

  test("a missing product gives 404, a bad id gives 400", async () => {
    await admin.delete("/api/admin/products/999999").expect(404);
    await admin.delete("/api/admin/products/abc").expect(400);
  });
});
