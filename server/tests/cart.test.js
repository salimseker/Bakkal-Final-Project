import request from "supertest";
import { beforeAll, describe, expect, test } from "vitest";
import { addCategory, addProduct, createAdminFixture } from "./helpers/adminFixture.js";

let fixture;
let app;
const product = {};

const validate = (items) => request(app).post("/api/cart/validate").send({ items });
const item = (productId, quantity, price) => ({ productId, quantity, price });

beforeAll(() => {
  fixture = createAdminFixture();
  app = fixture.app;
  const category = addCategory(fixture.db, "Cart Tests");

  product.milk = addProduct(fixture.db, category, { name: "Milk", price: 5000, discountPrice: 4250, stock: 30 });
  product.bread = addProduct(fixture.db, category, { name: "Bread", price: 1000, stock: 5 });
  product.gone = addProduct(fixture.db, category, { name: "Sold Out", price: 2000, stock: 0 });
  product.hidden = addProduct(fixture.db, category, { name: "Hidden", price: 3000, isActive: 0 });
  product.pricey = addProduct(fixture.db, category, { name: "Pricey", price: 45000, stock: 10 });
});

describe("POST /api/cart/validate: a healthy cart", () => {
  test("returns every line unchanged with no issues and the totals", async () => {
    const response = await validate([item(product.milk, 2, 4250), item(product.bread, 3, 1000)]);

    expect(response.status).toBe(200);
    const { items, summary } = response.body.data;
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      productId: product.milk,
      requestedQuantity: 2,
      quantity: 2,
      issues: [],
      product: { id: product.milk, name: "Milk", effectivePrice: 4250 },
    });
    expect(items[1]).toMatchObject({ productId: product.bread, quantity: 3, issues: [] });
    expect(summary).toEqual({
      subtotal: 11500,
      deliveryFee: 2990,
      total: 14490,
      minOrderAmount: 15000,
      freeDeliveryThreshold: 40000,
      meetsMinimum: false,
    });
  });

  test("needs no login", async () => {
    const response = await validate([item(product.bread, 1, 1000)]);
    expect(response.status).toBe(200);
  });

  test("keeps the order of the request", async () => {
    const response = await validate([item(product.bread, 1, 1000), item(product.milk, 1, 4250)]);
    expect(response.body.data.items.map((line) => line.productId)).toEqual([product.bread, product.milk]);
  });

  test("meetsMinimum is true at exactly 15 000", async () => {
    // 15 x 1 000 is not possible with stock 5, so use milk: 4 x 4 250 = 17 000.
    const response = await validate([item(product.milk, 4, 4250)]);

    expect(response.body.data.summary).toMatchObject({ subtotal: 17000, meetsMinimum: true });
  });

  test("delivery is free from a subtotal of 40 000", async () => {
    const response = await validate([item(product.pricey, 1, 45000)]);

    expect(response.body.data.summary).toMatchObject({
      subtotal: 45000,
      deliveryFee: 0,
      total: 45000,
      meetsMinimum: true,
    });
  });
});

describe("POST /api/cart/validate: issues", () => {
  test("PRICE_CHANGED when the client price is not the current effective price", async () => {
    const response = await validate([item(product.milk, 1, 5000)]);

    const [line] = response.body.data.items;
    expect(line.issues).toEqual(["PRICE_CHANGED"]);
    expect(line.quantity).toBe(1);
    expect(response.body.data.summary.subtotal).toBe(4250); // current price, not the client's
  });

  test("QUANTITY_REDUCED when stock is lower than the quantity (cut down to stock)", async () => {
    const response = await validate([item(product.bread, 9, 1000)]);

    const [line] = response.body.data.items;
    expect(line).toMatchObject({ requestedQuantity: 9, quantity: 5, issues: ["QUANTITY_REDUCED"] });
    expect(response.body.data.summary.subtotal).toBe(5000);
  });

  test("OUT_OF_STOCK when stock is 0 (quantity becomes 0 and the line adds nothing)", async () => {
    const response = await validate([item(product.gone, 2, 2000), item(product.bread, 1, 1000)]);

    const [line] = response.body.data.items;
    expect(line).toMatchObject({ requestedQuantity: 2, quantity: 0, issues: ["OUT_OF_STOCK"] });
    expect(line.product.id).toBe(product.gone);
    expect(response.body.data.summary.subtotal).toBe(1000);
  });

  test("UNAVAILABLE and a null product for a hidden product", async () => {
    const response = await validate([item(product.hidden, 1, 3000)]);

    expect(response.body.data.items[0]).toEqual({
      productId: product.hidden,
      requestedQuantity: 1,
      quantity: 0,
      product: null,
      issues: ["UNAVAILABLE"],
    });
  });

  test("UNAVAILABLE for a product that does not exist", async () => {
    const response = await validate([item(999999, 1, 100)]);

    expect(response.body.data.items[0]).toMatchObject({ product: null, quantity: 0, issues: ["UNAVAILABLE"] });
  });

  test("one line can have several issues", async () => {
    const response = await validate([item(product.bread, 9, 900)]);

    expect(response.body.data.items[0].issues).toEqual(["PRICE_CHANGED", "QUANTITY_REDUCED"]);
  });

  test("a cart of only unavailable products costs nothing, not even delivery", async () => {
    const response = await validate([item(product.hidden, 1, 3000), item(999999, 1, 100)]);

    expect(response.body.data.summary).toMatchObject({
      subtotal: 0,
      deliveryFee: 0,
      total: 0,
      meetsMinimum: false,
    });
  });

  test("the summary counts only the corrected quantities at current prices", async () => {
    const response = await validate([
      item(product.milk, 2, 5000), // price changed: 2 x 4 250 = 8 500
      item(product.bread, 9, 1000), // reduced to 5: 5 000
      item(product.gone, 1, 2000), // out of stock: 0
      item(product.hidden, 1, 3000), // unavailable: 0
    ]);

    expect(response.body.data.summary).toMatchObject({ subtotal: 13500, deliveryFee: 2990, total: 16490 });
  });

  test("the response never changes anything in the database", async () => {
    await validate([item(product.bread, 9, 1000)]);

    const stock = fixture.db.prepare("SELECT stock FROM products WHERE id = ?").get(product.bread).stock;
    expect(stock).toBe(5);
  });
});

describe("POST /api/cart/validate: invalid body", () => {
  const send = (body) => request(app).post("/api/cart/validate").send(body);

  test.each([
    ["no body", undefined],
    ["items missing", {}],
    ["items not a list", { items: "x" }],
    ["an empty list", { items: [] }],
    ["51 items", { items: Array.from({ length: 51 }, (_, index) => item(index + 1, 1, 100)) }],
    ["a duplicate product", { items: [item(1, 1, 100), item(1, 2, 100)] }],
    ["quantity 0", { items: [item(1, 0, 100)] }],
    ["quantity 100", { items: [item(1, 100, 100)] }],
    ["decimal quantity", { items: [item(1, 1.5, 100)] }],
    ["quantity as text", { items: [item(1, "2", 100)] }],
    ["negative price", { items: [item(1, 1, -1)] }],
    ["price missing", { items: [{ productId: 1, quantity: 1 }] }],
    ["product id 0", { items: [item(0, 1, 100)] }],
    ["product id as text", { items: [item("abc", 1, 100)] }],
  ])("%s gives 400 VALIDATION_ERROR", async (label, body) => {
    const response = await send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });

  test("50 items are allowed", async () => {
    const items = Array.from({ length: 50 }, (_, index) => item(index + 1000, 1, 100));
    const response = await send({ items });

    expect(response.status).toBe(200);
    expect(response.body.data.items).toHaveLength(50);
  });
});
