import request from "supertest";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { addCategory, addCoupon, addProduct, createAdminFixture, inDays } from "./helpers/adminFixture.js";

let fixture;
let customer;
let userId;
let otherUserId;
let addressId;
let milk; // 4 250 each (discounted from 5 000), stock 30
let bread; // 1 000 each, stock 5
let cheese; // 7 500 each, stock 3
let pricey; // 45 000 each, stock 10

const stockOf = (id) => fixture.db.prepare("SELECT stock FROM products WHERE id = ?").get(id).stock;
const count = (table) => fixture.db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n;
const line = (productId, quantity) => ({ productId, quantity });

const order = (overrides = {}) => ({
  items: [line(milk, 4)], // 17 000
  addressId,
  paymentMethod: "cash",
  ...overrides,
});
const place = (overrides, agent = customer) => agent.post("/api/orders").send(order(overrides));

function expectNothingSaved(stocks) {
  expect(count("orders")).toBe(0);
  expect(count("order_items")).toBe(0);
  expect(count("order_status_history")).toBe(0);
  for (const [id, stock] of Object.entries(stocks)) {
    expect(stockOf(Number(id))).toBe(stock);
  }
}

beforeEach(async () => {
  fixture = createAdminFixture();
  customer = await fixture.loginCustomer();

  const users = fixture.db.prepare("SELECT id, email FROM users").all();
  userId = users.find((user) => user.email === "customer@test.local").id;
  otherUserId = users.find((user) => user.email === "other@test.local").id;
  addressId = Number(
    fixture.db
      .prepare(
        `INSERT INTO addresses (user_id, title, city, district, full_address, is_default)
         VALUES (?, 'Home', 'İstanbul', 'Kadıköy', 'Moda Cad. No: 12 D: 4', 1)`,
      )
      .run(userId).lastInsertRowid,
  );

  const category = addCategory(fixture.db, "Order Tests");
  milk = addProduct(fixture.db, category, { name: "Milk", price: 5000, discountPrice: 4250, stock: 30 });
  bread = addProduct(fixture.db, category, { name: "Bread", price: 1000, stock: 5 });
  cheese = addProduct(fixture.db, category, { name: "Cheese", price: 7500, stock: 3 });
  pricey = addProduct(fixture.db, category, { name: "Pricey", price: 45000, stock: 10 });
});

describe("access control", () => {
  test("a visitor without login gets 401 and nothing is saved", async () => {
    const response = await request(fixture.app).post("/api/orders").send(order());

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
    expectNothingSaved({ [milk]: 30 });
  });

  test("an admin gets 403 (customers only)", async () => {
    const admin = await fixture.loginAdmin();
    const response = await place({}, admin);

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
    expectNothingSaved({ [milk]: 30 });
  });
});

describe("POST /api/orders: happy path", () => {
  test("creates the order (201) with a Location header and the full Order object", async () => {
    const response = await place({ note: "Please ring the bell twice." });

    expect(response.status).toBe(201);
    const { data } = response.body;
    expect(response.headers.location).toBe(`/api/orders/${data.id}`);
    expect(data).toEqual({
      id: expect.any(Number),
      status: "received",
      paymentMethod: "cash",
      address: { title: "Home", city: "İstanbul", district: "Kadıköy", fullAddress: "Moda Cad. No: 12 D: 4" },
      items: [{ productId: milk, productName: "Milk", unitPrice: 4250, quantity: 4, lineTotal: 17000 }],
      subtotal: 17000,
      discount: 0,
      deliveryFee: 2990,
      total: 19990,
      couponCode: null,
      note: "Please ring the bell twice.",
      history: [{ status: "received", changedAt: expect.any(String) }],
      canCancel: true,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
  });

  test("decreases the stock of every product by the ordered quantity", async () => {
    await place({ items: [line(milk, 4), line(bread, 5), line(cheese, 1)] }).expect(201);

    expect(stockOf(milk)).toBe(26);
    expect(stockOf(bread)).toBe(0);
    expect(stockOf(cheese)).toBe(2);
  });

  test("saves the order, its items and one history row made by the customer", async () => {
    const response = await place({ items: [line(milk, 4), line(cheese, 1)] });

    const orderRow = fixture.db.prepare("SELECT * FROM orders WHERE id = ?").get(response.body.data.id);
    expect(orderRow).toMatchObject({ user_id: userId, status: "received", payment_method: "cash" });
    expect(count("order_items")).toBe(2);
    const history = fixture.db.prepare("SELECT * FROM order_status_history").all();
    expect(history).toEqual([
      expect.objectContaining({ order_id: orderRow.id, status: "received", changed_by: userId }),
    ]);
  });

  test("the totals follow the rules: subtotal = sum of effective prices x quantity", async () => {
    const response = await place({ items: [line(milk, 2), line(bread, 3), line(cheese, 1)], paymentMethod: "card" });

    // 2 x 4 250 + 3 x 1 000 + 7 500 = 19 000
    expect(response.body.data).toMatchObject({
      paymentMethod: "card",
      subtotal: 19000,
      discount: 0,
      deliveryFee: 2990,
      total: 21990,
    });
    expect(response.body.data.items.map((item) => item.lineTotal)).toEqual([8500, 3000, 7500]);
  });

  test("delivery is free from a subtotal of 40 000", async () => {
    const response = await place({ items: [line(pricey, 1)] });

    expect(response.body.data).toMatchObject({ subtotal: 45000, deliveryFee: 0, total: 45000 });
  });

  test("an order at exactly the minimum (15 000) is accepted", async () => {
    // 2 x 7 500 = 15 000
    const response = await place({ items: [line(cheese, 2)] });

    expect(response.status).toBe(201);
    expect(response.body.data.subtotal).toBe(15000);
  });

  test("ordering exactly all of the stock is allowed and leaves 0", async () => {
    await place({ items: [line(cheese, 3)] }).expect(201);
    expect(stockOf(cheese)).toBe(0);
  });

  test("order numbers count up", async () => {
    const first = await place();
    const second = await place();

    expect(second.body.data.id).toBeGreaterThan(first.body.data.id);
  });

  test("the order belongs to the logged-in customer, whatever the body says", async () => {
    const response = await place({ userId: otherUserId, status: "delivered", total: 1 });

    const row = fixture.db.prepare("SELECT user_id, status, total FROM orders WHERE id = ?").get(response.body.data.id);
    expect(row).toEqual({ user_id: userId, status: "received", total: 19990 });
  });
});

describe("POST /api/orders: prices come from the server", () => {
  test("prices, names and totals sent by the client are ignored", async () => {
    const response = await place({
      items: [{ productId: milk, quantity: 4, price: 1, unitPrice: 1, lineTotal: 4, productName: "Free Milk" }],
      subtotal: 4,
      discount: 99999,
      deliveryFee: 0,
      total: 4,
    });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ subtotal: 17000, discount: 0, deliveryFee: 2990, total: 19990 });
    expect(response.body.data.items[0]).toMatchObject({ productName: "Milk", unitPrice: 4250, lineTotal: 17000 });
  });

  test("the item keeps the name and unit price of the moment, even if the product changes later", async () => {
    const response = await place();
    fixture.db.prepare("UPDATE products SET name = 'Renamed', price = 9999, discount_price = NULL WHERE id = ?").run(milk);

    const item = fixture.db.prepare("SELECT product_name, unit_price, line_total FROM order_items WHERE order_id = ?").get(response.body.data.id);
    expect(item).toEqual({ product_name: "Milk", unit_price: 4250, line_total: 17000 });
  });

  test("the address is copied into the order, so editing the address later does not change it", async () => {
    const response = await place();
    fixture.db.prepare("UPDATE addresses SET city = 'Ankara', full_address = 'Somewhere else 99' WHERE id = ?").run(addressId);

    const row = fixture.db.prepare("SELECT address_snapshot FROM orders WHERE id = ?").get(response.body.data.id);
    expect(JSON.parse(row.address_snapshot)).toEqual({
      title: "Home",
      city: "İstanbul",
      district: "Kadıköy",
      fullAddress: "Moda Cad. No: 12 D: 4",
    });
  });
});

describe("POST /api/orders: coupons", () => {
  test("wireframe example: 29 040 - 10 % (2 904) + 2 990 = 29 126", async () => {
    addCoupon(fixture.db, { code: "WELCOME10", type: "percent", value: 10, minOrder: 15000 });
    const basket = addProduct(fixture.db, addCategory(fixture.db, "Wireframe"), { name: "Basket", price: 14520, stock: 5 });

    const response = await place({ items: [line(basket, 2)], couponCode: "WELCOME10" });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      subtotal: 29040,
      discount: 2904,
      deliveryFee: 2990,
      total: 29126,
      couponCode: "WELCOME10",
    });
  });

  test("a percent coupon is taken off the subtotal", async () => {
    addCoupon(fixture.db, { code: "TENOFF", type: "percent", value: 10, minOrder: 0 });

    const response = await place({ items: [line(milk, 6), line(bread, 3), line(cheese, 1)], couponCode: "TENOFF" });

    // 6 x 4 250 + 3 x 1 000 + 7 500 = 36 000; 10 % = 3 600; delivery 2 990
    expect(response.body.data).toMatchObject({ subtotal: 36000, discount: 3600, deliveryFee: 2990, total: 35390 });
  });

  test("a fixed coupon takes its amount off", async () => {
    addCoupon(fixture.db, { code: "SAVE50", type: "fixed", value: 5000, minOrder: 0 });

    const response = await place({ couponCode: "SAVE50" });

    expect(response.body.data).toMatchObject({ subtotal: 17000, discount: 5000, total: 14990 });
  });

  test("the code may be lower case; it is saved in upper case", async () => {
    addCoupon(fixture.db, { code: "WELCOME10", type: "percent", value: 10 });

    const response = await place({ couponCode: "  welcome10 " });

    expect(response.status).toBe(201);
    expect(response.body.data.couponCode).toBe("WELCOME10");
  });

  test("an empty coupon box means no coupon", async () => {
    const response = await place({ couponCode: "" });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ couponCode: null, discount: 0 });
  });

  test("the delivery rule uses the subtotal before the coupon", async () => {
    addCoupon(fixture.db, { code: "BIG", type: "fixed", value: 10000, minOrder: 0 });

    const response = await place({ items: [line(pricey, 1)], couponCode: "BIG" });

    // 45 000 is free delivery even though 45 000 - 10 000 would be under 40 000.
    expect(response.body.data).toMatchObject({ subtotal: 45000, discount: 10000, deliveryFee: 0, total: 35000 });
  });

  test("the minimum order uses the subtotal before the coupon", async () => {
    addCoupon(fixture.db, { code: "HALF", type: "percent", value: 50, minOrder: 0 });

    const response = await place({ items: [line(cheese, 2)], couponCode: "HALF" }); // subtotal 15 000

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ subtotal: 15000, discount: 7500, total: 10490 });
  });

  test.each([
    ["NOT_FOUND", () => "NOSUCHCODE"],
    ["INACTIVE", () => (addCoupon(fixture.db, { code: "OFFLINE", isActive: 0 }), "OFFLINE")],
    ["EXPIRED", () => (addCoupon(fixture.db, { code: "OLD5", expiresAt: inDays(-1) }), "OLD5")],
    ["MIN_ORDER", () => (addCoupon(fixture.db, { code: "BIGMIN", minOrder: 99999 }), "BIGMIN")],
  ])("an invalid coupon (%s) gives 400 COUPON_INVALID and nothing is saved", async (reason, makeCode) => {
    const response = await place({ couponCode: makeCode() });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("COUPON_INVALID");
    expect(response.body.error.details[0]).toMatchObject({ field: "couponCode", reason });
    expectNothingSaved({ [milk]: 30 });
  });
});

describe("POST /api/orders: stock", () => {
  test("not enough stock gives 409 OUT_OF_STOCK with the details, and nothing is saved", async () => {
    const response = await place({ items: [line(milk, 4), line(cheese, 4)] });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("OUT_OF_STOCK");
    expect(response.body.error.details).toEqual([
      { productId: cheese, name: "Cheese", requested: 4, available: 3 },
    ]);
    expectNothingSaved({ [milk]: 30, [cheese]: 3 });
  });

  test("ALL stock problems are returned together", async () => {
    fixture.db.prepare("UPDATE products SET stock = 0 WHERE id = ?").run(bread);

    const response = await place({ items: [line(milk, 4), line(bread, 2), line(cheese, 9)] });

    expect(response.status).toBe(409);
    expect(response.body.error.details).toEqual([
      { productId: bread, name: "Bread", requested: 2, available: 0 },
      { productId: cheese, name: "Cheese", requested: 9, available: 3 },
    ]);
    expectNothingSaved({ [milk]: 30, [bread]: 0, [cheese]: 3 });
  });

  test("a product that was hidden counts as unavailable (available 0)", async () => {
    fixture.db.prepare("UPDATE products SET is_active = 0 WHERE id = ?").run(cheese);

    const response = await place({ items: [line(milk, 4), line(cheese, 1)] });

    expect(response.status).toBe(409);
    expect(response.body.error.details).toEqual([{ productId: cheese, name: "Cheese", requested: 1, available: 0 }]);
    expectNothingSaved({ [milk]: 30, [cheese]: 3 });
  });

  test("a product that does not exist counts as unavailable too", async () => {
    const response = await place({ items: [line(milk, 4), line(999999, 1)] });

    expect(response.status).toBe(409);
    expect(response.body.error.details).toEqual([
      { productId: 999999, name: "Unavailable product", requested: 1, available: 0 },
    ]);
    expectNothingSaved({ [milk]: 30 });
  });

  test("the stock check comes before the minimum check", async () => {
    // Too small AND not enough stock: the customer hears about the stock first.
    const response = await place({ items: [line(bread, 6)] });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("OUT_OF_STOCK");
  });

  test("the last unit goes to the first order; the second one is rejected and stock never goes below 0", async () => {
    fixture.db.prepare("UPDATE products SET stock = 2 WHERE id = ?").run(cheese);
    const other = await fixture.loginOtherCustomer();
    const otherAddress = Number(
      fixture.db
        .prepare(
          `INSERT INTO addresses (user_id, title, city, district, full_address, is_default)
           VALUES (?, 'Home', 'Ankara', 'Çankaya', 'Atatürk Blv. No: 100', 1)`,
        )
        .run(otherUserId).lastInsertRowid,
    );

    const first = await place({ items: [line(cheese, 2)] });
    const second = await place({ items: [line(cheese, 2)], addressId: otherAddress }, other);

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
    expect(second.body.error.details).toEqual([{ productId: cheese, name: "Cheese", requested: 2, available: 0 }]);
    expect(stockOf(cheese)).toBe(0);
    expect(count("orders")).toBe(1);
  });
});

describe("POST /api/orders: minimum order", () => {
  test("a subtotal under 15 000 gives 400 BELOW_MINIMUM_ORDER and nothing is saved", async () => {
    const response = await place({ items: [line(bread, 5), line(milk, 2)] }); // 5 000 + 8 500 = 13 500

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BELOW_MINIMUM_ORDER");
    expectNothingSaved({ [bread]: 5, [milk]: 30 });
  });

  test("one kurus under the minimum is still rejected", async () => {
    fixture.db.prepare("UPDATE products SET price = 7499 WHERE id = ?").run(cheese);

    const response = await place({ items: [line(cheese, 2)] }); // 14 998

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("BELOW_MINIMUM_ORDER");
  });
});

describe("POST /api/orders: address", () => {
  test("another customer's address gives 404 and nothing is saved", async () => {
    const foreign = Number(
      fixture.db
        .prepare(
          `INSERT INTO addresses (user_id, title, city, district, full_address, is_default)
           VALUES (?, 'Theirs', 'Ankara', 'Çankaya', 'Atatürk Blv. No: 100', 1)`,
        )
        .run(otherUserId).lastInsertRowid,
    );

    const response = await place({ addressId: foreign });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
    expectNothingSaved({ [milk]: 30 });
  });

  test("an address that does not exist gives 404", async () => {
    const response = await place({ addressId: 999999 });

    expect(response.status).toBe(404);
    expectNothingSaved({ [milk]: 30 });
  });
});

describe("POST /api/orders: all or nothing", () => {
  test("if saving fails half way, the stock change is rolled back too", async () => {
    // The last step of the order is the history row: make it fail after stock, order and items were written.
    fixture.db.exec(
      "CREATE TRIGGER fail_history BEFORE INSERT ON order_status_history BEGIN SELECT RAISE(ABORT, 'boom'); END;",
    );
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await place({ items: [line(milk, 4), line(bread, 5)] });

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe("INTERNAL_ERROR");
    expectNothingSaved({ [milk]: 30, [bread]: 5 });
    logged.mockRestore();
  });
});

describe("POST /api/orders: invalid body", () => {
  test.each([
    ["no body", undefined, "items"],
    ["items missing", { items: undefined }, "items"],
    ["items empty", { items: [] }, "items"],
    ["items not a list", { items: "milk" }, "items"],
    ["51 items", { items: Array.from({ length: 51 }, (_, index) => line(index + 1, 1)) }, "items"],
    ["the same product twice", { items: [line(1, 1), line(1, 2)] }, "items"],
    ["quantity 0", { items: [line(1, 0)] }, "items.0.quantity"],
    ["quantity 100", { items: [line(1, 100)] }, "items.0.quantity"],
    ["quantity with decimals", { items: [line(1, 1.5)] }, "items.0.quantity"],
    ["quantity as text", { items: [line(1, "2")] }, "items.0.quantity"],
    ["product id 0", { items: [line(0, 1)] }, "items.0.productId"],
    ["address missing", { addressId: undefined }, "addressId"],
    ["address as text", { addressId: "5" }, "addressId"],
    ["payment method missing", { paymentMethod: undefined }, "paymentMethod"],
    ["payment method unknown", { paymentMethod: "bitcoin" }, "paymentMethod"],
    ["note over 250 characters", { note: "n".repeat(251) }, "note"],
    ["coupon code as number", { couponCode: 10 }, "couponCode"],
  ])("%s gives 400 VALIDATION_ERROR on %s", async (label, change, field) => {
    const response = change === undefined ? await customer.post("/api/orders") : await place(change);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details.map((detail) => detail.field)).toContain(field);
    expectNothingSaved({ [milk]: 30 });
  });

  test("a note of exactly 250 characters is allowed, an empty note is saved as no note", async () => {
    const long = await place({ note: "n".repeat(250) });
    const empty = await place({ note: "   " });

    expect(long.status).toBe(201);
    expect(long.body.data.note).toHaveLength(250);
    expect(empty.body.data.note).toBeNull();
  });

  test("50 different items are allowed in one order", async () => {
    const category = addCategory(fixture.db, "Many");
    const items = Array.from({ length: 50 }, (_, index) =>
      line(addProduct(fixture.db, category, { name: `Item ${index}`, price: 1000, stock: 5 }), 1),
    );

    const response = await place({ items });

    expect(response.status).toBe(201);
    expect(response.body.data.items).toHaveLength(50);
    expect(response.body.data.subtotal).toBe(50000);
  });
});
