// One whole customer journey over HTTP, from sign-up to delivery, checked against the shapes of
// the API contract (API.md "Shared object shapes"): every object has exactly the documented
// fields, so a client written from the contract never meets a missing or a surprise field.

import request from "supertest";
import { beforeEach, describe, expect, test } from "vitest";
import { addCategory, addCoupon, addProduct, createAdminFixture } from "./helpers/adminFixture.js";

const SHAPES = {
  user: ["createdAt", "email", "id", "name", "phone", "role"],
  category: ["icon", "id", "name", "productCount", "slug"],
  product: [
    "barcode", "brand", "category", "createdAt", "description", "discountPrice", "effectivePrice", "id",
    "imageUrl", "isActive", "lowStockThreshold", "name", "price", "stock", "stockStatus", "unit", "updatedAt",
  ],
  address: ["city", "district", "fullAddress", "id", "isDefault", "title"],
  orderSummary: ["createdAt", "id", "itemCount", "status", "total"],
  orderItem: ["lineTotal", "productId", "productName", "quantity", "unitPrice"],
  customerOrder: [
    "address", "canCancel", "couponCode", "createdAt", "deliveryFee", "discount", "history", "id", "items",
    "note", "paymentMethod", "status", "subtotal", "total", "updatedAt",
  ],
  coupon: ["code", "createdAt", "expiresAt", "id", "isActive", "minOrder", "type", "value"],
};
const adminOrder = [...SHAPES.customerOrder, "customer"];
const adminSummary = [...SHAPES.orderSummary, "customer"];

const keysOf = (object) => Object.keys(object).sort();

let fixture;
let milk;
let admin;

beforeEach(async () => {
  fixture = createAdminFixture();
  const category = addCategory(fixture.db, "Journey", "journey");
  milk = addProduct(fixture.db, category, { name: "Milk", price: 5000, discountPrice: 4250, stock: 30 });
  addCoupon(fixture.db, { code: "JOURNEY10", type: "percent", value: 10, minOrder: 15000 });
  admin = await fixture.loginAdmin();
});

describe("a customer buys something and the shop delivers it", () => {
  test("sign up, shop, order, track; the shop prepares, ships and delivers; the numbers follow", async () => {
    const shopper = request.agent(fixture.app);

    // Sign up (this also logs the shopper in).
    const signUp = await shopper
      .post("/api/auth/register")
      .send({ name: "Journey Shopper", email: "journey@test.local", phone: "05321112233", password: "Journey123" })
      .expect(201);
    expect(keysOf(signUp.body.data)).toEqual(SHAPES.user);
    expect((await shopper.get("/api/auth/me").expect(200)).body.data.role).toBe("customer");

    // Browse.
    const categories = (await shopper.get("/api/categories").expect(200)).body.data;
    expect(keysOf(categories[0])).toEqual(SHAPES.category);
    const products = (await shopper.get("/api/products").expect(200)).body;
    expect(keysOf(products.data[0])).toEqual(SHAPES.product);
    expect(Object.keys(products.meta).sort()).toEqual(["limit", "page", "total", "totalPages"]);
    const detail = (await shopper.get(`/api/products/${milk}`).expect(200)).body.data;
    expect(keysOf(detail)).toEqual([...SHAPES.product, "related"].sort());

    // Check the cart, add an address, try a coupon.
    const cart = await shopper.post("/api/cart/validate").send({ items: [{ productId: milk, quantity: 4, price: 4250 }] });
    expect(cart.body.data.summary).toMatchObject({ subtotal: 17000, meetsMinimum: true });
    const address = (
      await shopper
        .post("/api/addresses")
        .send({ title: "Home", city: "İstanbul", district: "Kadıköy", fullAddress: "Moda Cad. No: 12 D: 4" })
        .expect(201)
    ).body.data;
    expect(keysOf(address)).toEqual(SHAPES.address);
    await shopper.post("/api/coupons/validate").send({ code: "JOURNEY10", subtotal: 17000 }).expect(200);

    // Order: 17 000 - 10 % + 29.90 delivery.
    const placed = await shopper
      .post("/api/orders")
      .send({
        items: [{ productId: milk, quantity: 4 }],
        addressId: address.id,
        paymentMethod: "card",
        couponCode: "JOURNEY10",
        note: "Ring twice",
      })
      .expect(201);
    const order = placed.body.data;
    expect(keysOf(order)).toEqual(SHAPES.customerOrder);
    expect(keysOf(order.items[0])).toEqual(SHAPES.orderItem);
    expect(order).toMatchObject({ subtotal: 17000, discount: 1700, deliveryFee: 2990, total: 18290, canCancel: true });

    // Track it.
    const mine = (await shopper.get("/api/orders?status=active").expect(200)).body.data;
    expect(keysOf(mine[0])).toEqual(SHAPES.orderSummary);
    expect(mine.map((entry) => entry.id)).toEqual([order.id]);

    // The shop sees it, with the customer, and works on it.
    const queue = (await admin.get("/api/admin/orders?status=received").expect(200)).body;
    expect(keysOf(queue.data[0])).toEqual(adminSummary.sort());
    expect(queue.meta.statusCounts.received).toBe(1);
    const asAdmin = (await admin.get(`/api/admin/orders/${order.id}`).expect(200)).body.data;
    expect(keysOf(asAdmin)).toEqual(adminOrder.sort());
    expect(asAdmin.customer).toMatchObject({ name: "Journey Shopper", email: "journey@test.local" });

    for (const status of ["preparing", "on_the_way", "delivered"]) {
      await admin.patch(`/api/admin/orders/${order.id}/status`).send({ status }).expect(200);
    }

    // The customer sees the finished order and can no longer cancel it.
    const done = (await shopper.get(`/api/orders/${order.id}`).expect(200)).body.data;
    expect(done.status).toBe("delivered");
    expect(done.canCancel).toBe(false);
    expect(done.history.map((entry) => entry.status)).toEqual(["received", "preparing", "on_the_way", "delivered"]);
    expect((await shopper.get("/api/orders?status=past").expect(200)).body.data).toHaveLength(1);
    expect((await shopper.post(`/api/orders/${order.id}/cancel`)).body.error.code).toBe("INVALID_STATUS_CHANGE");

    // The dashboard and the stock follow.
    expect((await admin.get("/api/admin/stats/summary").expect(200)).body.data).toMatchObject({
      todayOrders: 1,
      todayRevenue: 18290,
      waitingOrders: 0,
    });
    expect((await admin.get("/api/admin/stats/top-products").expect(200)).body.data).toEqual([
      { productId: milk, name: "Milk", unitsSold: 4 },
    ]);
    expect(fixture.db.prepare("SELECT stock FROM products WHERE id = ?").get(milk).stock).toBe(26);

    // A product that was ordered cannot be deleted any more.
    const deleted = await admin.delete(`/api/admin/products/${milk}`);
    expect(deleted.status).toBe(409);
    expect(deleted.body.error.code).toBe("PRODUCT_HAS_ORDERS");
  });

  test("a cancelled order gives the stock back and leaves the sales numbers", async () => {
    const shopper = await fixture.loginCustomer();
    const customerId = fixture.db.prepare("SELECT id FROM users WHERE email = 'customer@test.local'").get().id;
    const addressId = Number(
      fixture.db
        .prepare(
          `INSERT INTO addresses (user_id, title, city, district, full_address, is_default)
           VALUES (?, 'Home', 'İstanbul', 'Kadıköy', 'Moda Cad. No: 12 D: 4', 1)`,
        )
        .run(customerId).lastInsertRowid,
    );
    const order = (
      await shopper
        .post("/api/orders")
        .send({ items: [{ productId: milk, quantity: 4 }], addressId, paymentMethod: "cash" })
        .expect(201)
    ).body.data;

    const cancelled = await shopper.post(`/api/orders/${order.id}/cancel`).expect(200);

    expect(cancelled.body.data.status).toBe("cancelled");
    expect(fixture.db.prepare("SELECT stock FROM products WHERE id = ?").get(milk).stock).toBe(30);
    expect((await admin.get("/api/admin/stats/summary")).body.data).toMatchObject({ todayOrders: 0, todayRevenue: 0 });
  });
});
