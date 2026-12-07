import request from "supertest";
import { beforeAll, describe, expect, test } from "vitest";
import { addCoupon, createAdminFixture, inDays } from "./helpers/adminFixture.js";

let fixture;
let admin;
let customer;

const validCoupon = (overrides = {}) => ({
  code: "SUMMER20",
  type: "percent",
  value: 20,
  minOrder: 20000,
  expiresAt: "2027-06-30T20:59:59.000Z",
  ...overrides,
});

const countCoupons = () => fixture.db.prepare("SELECT COUNT(*) AS n FROM coupons").get().n;

beforeAll(async () => {
  fixture = createAdminFixture();
  admin = await fixture.loginAdmin();
  customer = await fixture.loginCustomer();
});

describe("access control", () => {
  const routes = [
    ["get", "/api/admin/coupons"],
    ["post", "/api/admin/coupons"],
    ["put", "/api/admin/coupons/1"],
  ];

  test.each(routes)("%s %s: a customer gets 403 FORBIDDEN", async (method, path) => {
    const response = await customer[method](path).send(validCoupon());

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  test.each(routes)("%s %s: a visitor without login gets 401 UNAUTHORIZED", async (method, path) => {
    const response = await request(fixture.app)[method](path).send(validCoupon());

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  test("a customer cannot create a coupon (nothing is saved)", async () => {
    const before = countCoupons();
    await customer.post("/api/admin/coupons").send(validCoupon({ code: "SNEAKY" })).expect(403);
    expect(countCoupons()).toBe(before);
  });
});

describe("GET /api/admin/coupons", () => {
  test("lists the coupons newest first, including inactive and expired ones", async () => {
    const separate = createAdminFixture(); // its own database, so the order is not mixed with other tests
    const insert = separate.db.prepare(
      "INSERT INTO coupons (code, type, value, expires_at, is_active, created_at) VALUES (?, 'fixed', 100, ?, ?, ?)",
    );
    insert.run("OLDEST", inDays(10), 1, "2026-11-01T10:00:00.000Z");
    insert.run("MIDDLE", inDays(10), 0, "2026-11-02T10:00:00.000Z");
    insert.run("NEWEST", inDays(-3), 1, "2026-11-03T10:00:00.000Z");
    const agent = await separate.loginAdmin();

    const response = await agent.get("/api/admin/coupons");

    expect(response.status).toBe(200);
    expect(response.body.data.map((coupon) => coupon.code)).toEqual(["NEWEST", "MIDDLE", "OLDEST"]);
    expect(response.body.data[1].isActive).toBe(false);
  });

  test("returns the Coupon object of the contract", async () => {
    const created = await admin.post("/api/admin/coupons").send(validCoupon({ code: "SHAPE10" }));
    const list = await admin.get("/api/admin/coupons");

    expect(list.body.data.find((coupon) => coupon.code === "SHAPE10")).toEqual({
      id: created.body.data.id,
      code: "SHAPE10",
      type: "percent",
      value: 20,
      minOrder: 20000,
      expiresAt: "2027-06-30T20:59:59.000Z",
      isActive: true,
      createdAt: expect.any(String),
    });
  });
});

describe("POST /api/admin/coupons", () => {
  test("creates a coupon (201); isActive defaults to true", async () => {
    const response = await admin.post("/api/admin/coupons").send(validCoupon({ code: "NEWONE" }));

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      code: "NEWONE",
      type: "percent",
      value: 20,
      minOrder: 20000,
      isActive: true,
    });
  });

  test("the code is stored in upper case and trimmed", async () => {
    const response = await admin.post("/api/admin/coupons").send(validCoupon({ code: "  mixedCase1 " }));

    expect(response.status).toBe(201);
    expect(response.body.data.code).toBe("MIXEDCASE1");
  });

  test("a fixed coupon can be created inactive", async () => {
    const response = await admin
      .post("/api/admin/coupons")
      .send(validCoupon({ code: "FIXED100", type: "fixed", value: 10000, isActive: false }));

    expect(response.body.data).toMatchObject({ type: "fixed", value: 10000, isActive: false });
  });

  test("the expiry may be sent with an offset and is saved as UTC", async () => {
    const response = await admin
      .post("/api/admin/coupons")
      .send(validCoupon({ code: "OFFSET1", expiresAt: "2027-01-01T03:00:00+03:00" }));

    expect(response.body.data.expiresAt).toBe("2027-01-01T00:00:00.000Z");
  });

  test("the new coupon works for a customer right away", async () => {
    await admin.post("/api/admin/coupons").send(validCoupon({ code: "USEIT10", value: 10, minOrder: 0 })).expect(201);

    const response = await customer.post("/api/coupons/validate").send({ code: "useit10", subtotal: 10000 });
    expect(response.body.data.discount).toBe(1000);
  });

  test("the same code gives 409 COUPON_EXISTS and saves nothing", async () => {
    await admin.post("/api/admin/coupons").send(validCoupon({ code: "TWICE" })).expect(201);
    const before = countCoupons();

    const response = await admin.post("/api/admin/coupons").send(validCoupon({ code: "twice" }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("COUPON_EXISTS");
    expect(countCoupons()).toBe(before);
  });

  test("a percent coupon of 90 is allowed, 91 is not", async () => {
    await admin.post("/api/admin/coupons").send(validCoupon({ code: "PCT90", value: 90 })).expect(201);

    const response = await admin.post("/api/admin/coupons").send(validCoupon({ code: "PCT91", value: 91 }));
    expect(response.status).toBe(400);
    expect(response.body.error.details.map((detail) => detail.field)).toContain("value");
  });

  test("a fixed coupon may be worth more than 90", async () => {
    await admin.post("/api/admin/coupons").send(validCoupon({ code: "FIX500", type: "fixed", value: 50000 })).expect(201);
  });

  test.each([
    ["code missing", { code: undefined }, "code"],
    ["code too short", { code: "AB" }, "code"],
    ["code too long", { code: "A".repeat(21) }, "code"],
    ["code with a dash", { code: "SAVE-10" }, "code"],
    ["code with a space inside", { code: "SAVE 10" }, "code"],
    ["code with a Turkish letter", { code: "ÇİKOLATA" }, "code"],
    ["type unknown", { type: "bogo" }, "type"],
    ["type missing", { type: undefined }, "type"],
    ["value zero", { value: 0 }, "value"],
    ["value negative", { value: -5 }, "value"],
    ["value with decimals", { value: 5.5 }, "value"],
    ["value as text", { value: "10" }, "value"],
    ["value too large", { type: "fixed", value: 10_000_001 }, "value"],
    ["min order negative", { minOrder: -1 }, "minOrder"],
    ["min order missing", { minOrder: undefined }, "minOrder"],
    ["min order with decimals", { minOrder: 10.5 }, "minOrder"],
    ["expiry missing", { expiresAt: undefined }, "expiresAt"],
    ["expiry not a date", { expiresAt: "next week" }, "expiresAt"],
    ["expiry a date without a time", { expiresAt: "2027-01-01" }, "expiresAt"],
    ["isActive as text", { isActive: "yes" }, "isActive"],
  ])("%s gives 400 on %s", async (label, change, field) => {
    const before = countCoupons();
    const response = await admin.post("/api/admin/coupons").send(validCoupon(change));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(response.body.error.details.map((detail) => detail.field)).toContain(field);
    expect(countCoupons()).toBe(before);
  });
});

describe("PUT /api/admin/coupons/:id", () => {
  test("replaces every field (200)", async () => {
    const created = await admin.post("/api/admin/coupons").send(validCoupon({ code: "BEFORE10" }));
    const { id } = created.body.data;

    const response = await admin.put(`/api/admin/coupons/${id}`).send({
      code: "AFTER15",
      type: "fixed",
      value: 1500,
      minOrder: 5000,
      expiresAt: "2028-01-01T00:00:00.000Z",
      isActive: false,
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      id,
      code: "AFTER15",
      type: "fixed",
      value: 1500,
      minOrder: 5000,
      expiresAt: "2028-01-01T00:00:00.000Z",
      isActive: false,
    });
    expect(response.body.data.createdAt).toBe(created.body.data.createdAt);
  });

  test("deactivating with isActive: false stops customers from using it", async () => {
    const created = await admin.post("/api/admin/coupons").send(validCoupon({ code: "STOPME", minOrder: 0 }));
    const { id } = created.body.data;
    await customer.post("/api/coupons/validate").send({ code: "STOPME", subtotal: 5000 }).expect(200);

    await admin.put(`/api/admin/coupons/${id}`).send(validCoupon({ code: "STOPME", minOrder: 0, isActive: false })).expect(200);

    const response = await customer.post("/api/coupons/validate").send({ code: "STOPME", subtotal: 5000 });
    expect(response.body.error.details[0].reason).toBe("INACTIVE");
  });

  test("an expired coupon can be edited and given a new expiry", async () => {
    const id = addCoupon(fixture.db, { code: "REVIVE", expiresAt: inDays(-10), minOrder: 0 });
    await customer.post("/api/coupons/validate").send({ code: "REVIVE", subtotal: 5000 }).expect(400);

    await admin.put(`/api/admin/coupons/${id}`).send(validCoupon({ code: "REVIVE", minOrder: 0, expiresAt: inDays(5) })).expect(200);

    await customer.post("/api/coupons/validate").send({ code: "REVIVE", subtotal: 5000 }).expect(200);
  });

  test("keeping its own code is not a conflict", async () => {
    const created = await admin.post("/api/admin/coupons").send(validCoupon({ code: "KEEPCODE" }));

    await admin.put(`/api/admin/coupons/${created.body.data.id}`).send(validCoupon({ code: "keepcode", value: 30 })).expect(200);
  });

  test("another coupon's code gives 409 COUPON_EXISTS and changes nothing", async () => {
    await admin.post("/api/admin/coupons").send(validCoupon({ code: "HOLDER" }));
    const created = await admin.post("/api/admin/coupons").send(validCoupon({ code: "WANTSIT" }));

    const response = await admin.put(`/api/admin/coupons/${created.body.data.id}`).send(validCoupon({ code: "HOLDER" }));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("COUPON_EXISTS");
    const list = await admin.get("/api/admin/coupons");
    expect(list.body.data.map((coupon) => coupon.code)).toContain("WANTSIT");
  });

  test("a missing coupon gives 404", async () => {
    const response = await admin.put("/api/admin/coupons/999999").send(validCoupon());

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe("NOT_FOUND");
  });

  test("invalid data gives 400, a bad id gives 400", async () => {
    const created = await admin.post("/api/admin/coupons").send(validCoupon({ code: "VALIDPUT" }));

    await admin.put(`/api/admin/coupons/${created.body.data.id}`).send(validCoupon({ value: 0 })).expect(400);
    await admin.put("/api/admin/coupons/abc").send(validCoupon()).expect(400);
  });
});
