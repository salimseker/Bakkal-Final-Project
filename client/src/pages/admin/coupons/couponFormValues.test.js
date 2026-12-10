import { describe, expect, test } from "vitest";
import {
  EMPTY_COUPON_FORM,
  couponToFormValues,
  endOfDayIso,
  formValuesToPayload,
  isCouponExpired,
  toDateInputValue,
  validateCouponForm,
} from "./couponFormValues.js";

const TODAY = "2026-12-10";
const VALID = { ...EMPTY_COUPON_FORM, code: "welcome10", value: "10", minOrder: "150", expiresOn: "2026-12-31" };

function errorsOf(changes, options = { isNew: true, today: TODAY }) {
  return validateCouponForm({ ...VALID, ...changes }, options);
}

describe("validateCouponForm", () => {
  test("accepts a valid percent coupon", () => {
    expect(errorsOf({})).toEqual({});
  });

  test("lists every empty required field", () => {
    expect(Object.keys(validateCouponForm(EMPTY_COUPON_FORM, { isNew: true, today: TODAY }))).toEqual([
      "code",
      "value",
      "expiresOn",
    ]);
  });

  test.each([["ab"], ["TOO-LONG"], ["A".repeat(21)], ["İNDİRİM"]])("rejects the code %s", (code) => {
    expect(errorsOf({ code })).toHaveProperty("code");
  });

  test.each([["0"], ["91"], ["12.5"], ["ten"]])("rejects the percent %s", (value) => {
    expect(errorsOf({ value }).value).toBe("Enter a whole percent from 1 to 90.");
  });

  test("reads a fixed amount in lira with a comma or a dot", () => {
    expect(errorsOf({ type: "fixed", value: "25,50" })).toEqual({});
    expect(errorsOf({ type: "fixed", value: "0" })).toHaveProperty("value");
    expect(errorsOf({ type: "fixed", value: "100001" }).value).toBe("The amount is too large.");
  });

  test("allows 0 as the minimum but not text", () => {
    expect(errorsOf({ minOrder: "0" })).toEqual({});
    expect(errorsOf({ minOrder: "" })).toHaveProperty("minOrder");
  });

  test("rejects a past last day only for a new coupon", () => {
    expect(errorsOf({ expiresOn: "2026-12-09" }).expiresOn).toBe("The last day must be today or later.");
    expect(errorsOf({ expiresOn: TODAY })).toEqual({});
    expect(errorsOf({ expiresOn: "2026-12-09" }, { isNew: false, today: TODAY })).toEqual({});
  });
});

describe("form values and coupons", () => {
  test("builds the API body in kuruş with the code in capitals", () => {
    expect(formValuesToPayload({ ...VALID, type: "fixed", value: "25,50" })).toEqual({
      code: "WELCOME10",
      type: "fixed",
      value: 2550,
      minOrder: 15000,
      expiresAt: endOfDayIso("2026-12-31"),
      isActive: true,
    });
  });

  test("the last day ends at 23:59:59 local time", () => {
    const end = new Date(endOfDayIso("2026-12-31"));

    expect(toDateInputValue(end)).toBe("2026-12-31");
    expect([end.getHours(), end.getMinutes(), end.getSeconds()]).toEqual([23, 59, 59]);
  });

  test("turns a coupon back into form values", () => {
    const coupon = { ...formValuesToPayload({ ...VALID, type: "fixed", value: "40" }), id: 3 };

    expect(couponToFormValues(coupon)).toEqual({
      code: "WELCOME10",
      type: "fixed",
      value: "40.00",
      minOrder: "150.00",
      expiresOn: "2026-12-31",
      isActive: true,
    });
  });

  test("knows when a coupon is expired", () => {
    const coupon = { expiresAt: "2026-12-10T12:00:00.000Z" };

    expect(isCouponExpired(coupon, Date.parse("2026-12-10T12:00:01.000Z"))).toBe(true);
    expect(isCouponExpired(coupon, Date.parse("2026-12-10T11:59:59.000Z"))).toBe(false);
  });
});
