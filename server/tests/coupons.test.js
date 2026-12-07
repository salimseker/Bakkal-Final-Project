import request from "supertest";
import { beforeAll, describe, expect, test } from "vitest";
import { addCoupon, createAdminFixture, inDays } from "./helpers/adminFixture.js";

let fixture;
let customer;
let admin;

const check = (body) => customer.post("/api/coupons/validate").send(body);

beforeAll(async () => {
  fixture = createAdminFixture();
  customer = await fixture.loginCustomer();
  admin = await fixture.loginAdmin();

  addCoupon(fixture.db, { code: "WELCOME10", type: "percent", value: 10, minOrder: 15000 });
  addCoupon(fixture.db, { code: "SAVE50", type: "fixed", value: 5000, minOrder: 40000 });
  addCoupon(fixture.db, { code: "OLD5", type: "percent", value: 5, expiresAt: inDays(-1) });
  addCoupon(fixture.db, { code: "OFFLINE", type: "percent", value: 20, isActive: 0 });
  addCoupon(fixture.db, { code: "OFFOLD", type: "percent", value: 20, isActive: 0, expiresAt: inDays(-5) });
  addCoupon(fixture.db, { code: "TINY", type: "fixed", value: 9000 });
});

describe("access control", () => {
  test("a visitor without login gets 401", async () => {
    const response = await request(fixture.app).post("/api/coupons/validate").send({ code: "WELCOME10", subtotal: 20000 });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("UNAUTHORIZED");
  });

  test("an admin gets 403 (customers only)", async () => {
    const response = await admin.post("/api/coupons/validate").send({ code: "WELCOME10", subtotal: 20000 });

    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("FORBIDDEN");
  });
});

describe("POST /api/coupons/validate: valid coupons", () => {
  test("percent coupon: returns code, type, value and the discount (wireframe example)", async () => {
    const response = await check({ code: "WELCOME10", subtotal: 29040 });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ code: "WELCOME10", type: "percent", value: 10, discount: 2904 });
  });

  test("percent coupon rounds the discount down", async () => {
    const response = await check({ code: "WELCOME10", subtotal: 15005 });
    expect(response.body.data.discount).toBe(1500); // 1 500.5
  });

  test("fixed coupon: the fixed amount", async () => {
    const response = await check({ code: "SAVE50", subtotal: 45000 });
    expect(response.body.data).toEqual({ code: "SAVE50", type: "fixed", value: 5000, discount: 5000 });
  });

  test("fixed coupon: never more than the subtotal", async () => {
    const response = await check({ code: "TINY", subtotal: 4000 });
    expect(response.body.data.discount).toBe(4000);
  });

  test("the code may be lower case or have spaces around it", async () => {
    const response = await check({ code: "  welcome10 ", subtotal: 20000 });

    expect(response.status).toBe(200);
    expect(response.body.data.code).toBe("WELCOME10");
  });

  test("a subtotal exactly at the minimum is enough", async () => {
    const response = await check({ code: "WELCOME10", subtotal: 15000 });
    expect(response.status).toBe(200);
  });

  test("nothing is saved: a check does not change any coupon", async () => {
    const before = fixture.db.prepare("SELECT * FROM coupons ORDER BY id").all();
    await check({ code: "WELCOME10", subtotal: 20000 });
    expect(fixture.db.prepare("SELECT * FROM coupons ORDER BY id").all()).toEqual(before);
  });
});

describe("POST /api/coupons/validate: COUPON_INVALID", () => {
  const expectInvalid = (response, reason) => {
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("COUPON_INVALID");
    expect(response.body.error.details).toEqual([
      { field: "couponCode", message: response.body.error.message, reason },
    ]);
  };

  test("NOT_FOUND for a code that does not exist", async () => {
    const response = await check({ code: "NOSUCHCODE", subtotal: 20000 });

    expectInvalid(response, "NOT_FOUND");
    expect(response.body.error.message).toBe("This coupon code does not exist.");
  });

  test("NOT_FOUND (not a validation error) for text that cannot be a code", async () => {
    expectInvalid(await check({ code: "not a code!", subtotal: 20000 }), "NOT_FOUND");
  });

  test("INACTIVE for a deactivated coupon", async () => {
    expectInvalid(await check({ code: "OFFLINE", subtotal: 20000 }), "INACTIVE");
  });

  test("EXPIRED for a coupon past its expiry", async () => {
    expectInvalid(await check({ code: "OLD5", subtotal: 20000 }), "EXPIRED");
  });

  test("INACTIVE is reported before EXPIRED when both apply", async () => {
    expectInvalid(await check({ code: "OFFOLD", subtotal: 20000 }), "INACTIVE");
  });

  test("MIN_ORDER when the subtotal is under the minimum, and the message says how much", async () => {
    const response = await check({ code: "SAVE50", subtotal: 39999 });

    expectInvalid(response, "MIN_ORDER");
    expect(response.body.error.message).toBe("This coupon needs an order of at least 400.00 TL.");
  });

  test("EXPIRED is reported before MIN_ORDER when both apply", async () => {
    addCoupon(fixture.db, { code: "OLDMIN", expiresAt: inDays(-2), minOrder: 99999 });
    expectInvalid(await check({ code: "OLDMIN", subtotal: 100 }), "EXPIRED");
  });

  test("a coupon expiring in the future minute is still valid", async () => {
    addCoupon(fixture.db, { code: "LASTCALL", expiresAt: new Date(Date.now() + 60_000).toISOString() });
    expect((await check({ code: "LASTCALL", subtotal: 20000 })).status).toBe(200);
  });
});

describe("POST /api/coupons/validate: invalid body", () => {
  test.each([
    ["no body", undefined],
    ["code missing", { subtotal: 20000 }],
    ["code blank", { code: "   ", subtotal: 20000 }],
    ["code too long", { code: "x".repeat(41), subtotal: 20000 }],
    ["code as number", { code: 10, subtotal: 20000 }],
    ["subtotal missing", { code: "WELCOME10" }],
    ["subtotal as text", { code: "WELCOME10", subtotal: "20000" }],
    ["subtotal with decimals", { code: "WELCOME10", subtotal: 200.5 }],
    ["negative subtotal", { code: "WELCOME10", subtotal: -1 }],
  ])("%s gives 400 VALIDATION_ERROR", async (label, body) => {
    const response = await customer.post("/api/coupons/validate").send(body);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});
