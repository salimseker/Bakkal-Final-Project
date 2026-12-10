// Admin coupon endpoints (API.md §5 "Coupons"). Coupons are never deleted:
// they are switched off with isActive: false. Every function throws ApiError on failure.

import { request } from "../http.js";

const COUPONS_PATH = "/api/admin/coupons";

/** GET /api/admin/coupons → { data: Coupon[] }, newest first (the envelope, for useApi). */
export function listCoupons({ signal } = {}) {
  return request(COUPONS_PATH, { signal });
}

/** POST /api/admin/coupons → Coupon. 409 COUPON_EXISTS for a used code. */
export async function createCoupon(values) {
  const { data } = await request(COUPONS_PATH, { method: "POST", body: values });
  return data;
}

/** PUT /api/admin/coupons/:id → Coupon. Replaces every field, so always send all of them. */
export async function updateCoupon(id, values) {
  const { data } = await request(`${COUPONS_PATH}/${id}`, { method: "PUT", body: values });
  return data;
}

/** Switches a coupon on or off, keeping its other fields. */
export function setCouponActive(coupon, isActive) {
  const { code, type, value, minOrder, expiresAt } = coupon;
  return updateCoupon(coupon.id, { code, type, value, minOrder, expiresAt, isActive });
}
