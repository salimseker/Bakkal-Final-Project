import { afterEach, describe, expect, test, vi } from "vitest";
import { createCoupon, listCoupons, setCouponActive, updateCoupon } from "./coupons.js";

const COUPON = {
  id: 1,
  code: "WELCOME10",
  type: "percent",
  value: 10,
  minOrder: 15000,
  expiresAt: "2099-12-31T20:59:59.000Z",
  isActive: true,
  createdAt: "2026-12-01T09:00:00.000Z",
};
const BODY = { code: "WELCOME10", type: "percent", value: 10, minOrder: 15000, expiresAt: COUPON.expiresAt };

function mockFetch(body, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("admin coupons API", () => {
  test("lists coupons and keeps the envelope for useApi", async () => {
    const fetchMock = mockFetch({ data: [COUPON] });

    await expect(listCoupons()).resolves.toEqual({ data: [COUPON] });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/coupons");
  });

  test("creates a coupon", async () => {
    const fetchMock = mockFetch({ data: COUPON }, 201);

    await expect(createCoupon({ ...BODY, isActive: true })).resolves.toEqual(COUPON);
    const [path, options] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/admin/coupons");
    expect(options.method).toBe("POST");
  });

  test("replaces a coupon and throws COUPON_EXISTS", async () => {
    const fetchMock = mockFetch({ error: { code: "COUPON_EXISTS", message: "Used." } }, 409);

    await expect(updateCoupon(1, { ...BODY, isActive: true })).rejects.toMatchObject({ code: "COUPON_EXISTS" });
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/coupons/1");
    expect(fetchMock.mock.calls[0][1].method).toBe("PUT");
  });

  test("deactivates a coupon by sending all of its fields", async () => {
    const fetchMock = mockFetch({ data: { ...COUPON, isActive: false } });

    await setCouponActive(COUPON, false);

    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ ...BODY, isActive: false });
  });
});
