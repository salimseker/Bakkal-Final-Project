// Coupon form values (all text, as typed) and the coupon the API expects.
// The checks mirror the server (API.md §1 limits, couponBodySchema):
// code 3–20 letters/digits, percent 1–90, fixed amounts and minimum in kuruş.

import { kurusToLiraText, parseLira } from "../../../components/admin/productFormValues.js";

export const COUPON_CODE_MAX_LENGTH = 20;
export const MAX_PERCENT = 90;
const MAX_MONEY_KURUS = 10_000_000;
const CODE_PATTERN = /^[A-Za-z0-9]{3,20}$/;
const WHOLE_NUMBER_PATTERN = /^\d+$/;
// A coupon works until the end of its last day, in the admin's time zone.
const END_OF_DAY = "T23:59:59";

export const COUPON_TYPE_LABELS = Object.freeze({ percent: "Percent off", fixed: "Fixed amount off" });

// Order in which errors get focus: the same as on screen.
export const COUPON_FIELD_ORDER = Object.freeze(["code", "type", "value", "minOrder", "expiresOn"]);

export const EMPTY_COUPON_FORM = Object.freeze({
  code: "",
  type: "percent",
  value: "",
  minOrder: "0",
  expiresOn: "",
  isActive: true,
});

const twoDigits = (number) => String(number).padStart(2, "0");

/** Date (or ISO text) → "2026-12-31" in the admin's time zone, as a date input wants it. */
export function toDateInputValue(date) {
  const value = new Date(date);
  return `${value.getFullYear()}-${twoDigits(value.getMonth() + 1)}-${twoDigits(value.getDate())}`;
}

/** "2026-12-31" → ISO time of 23:59:59 that day in the admin's time zone. */
export function endOfDayIso(dateText) {
  return new Date(`${dateText}${END_OF_DAY}`).toISOString();
}

export function isCouponExpired(coupon, now = Date.now()) {
  return Date.parse(coupon.expiresAt) < now;
}

/** Percent: whole number; fixed: lira text → kuruş. null when it cannot be read. */
function parseCouponValue(type, text) {
  if (type === "fixed") return parseLira(text);
  const trimmed = text.trim();
  return WHOLE_NUMBER_PATTERN.test(trimmed) ? Number(trimmed) : null;
}

export function couponToFormValues(coupon) {
  return {
    code: coupon.code,
    type: coupon.type,
    value: coupon.type === "fixed" ? kurusToLiraText(coupon.value) : String(coupon.value),
    minOrder: kurusToLiraText(coupon.minOrder),
    expiresOn: toDateInputValue(coupon.expiresAt),
    isActive: coupon.isActive,
  };
}

/** Call only after validateCouponForm returned no errors. */
export function formValuesToPayload(values) {
  return {
    code: values.code.trim().toUpperCase(),
    type: values.type,
    value: parseCouponValue(values.type, values.value),
    minOrder: parseLira(values.minOrder),
    expiresAt: endOfDayIso(values.expiresOn),
    isActive: values.isActive,
  };
}

function valueError(type, text) {
  const value = parseCouponValue(type, text);
  if (type === "percent") {
    return value === null || value < 1 || value > MAX_PERCENT
      ? `Enter a whole percent from 1 to ${MAX_PERCENT}.`
      : null;
  }
  if (value === null || value < 1) return "Enter an amount like 25 or 25.50.";
  return value > MAX_MONEY_KURUS ? "The amount is too large." : null;
}

function minOrderError(text) {
  const value = parseLira(text);
  if (value === null) return "Enter an amount like 150, or 0 for no minimum.";
  return value > MAX_MONEY_KURUS ? "The amount is too large." : null;
}

function expiryError(expiresOn, { isNew, today }) {
  if (expiresOn === "") return "Choose the last day the coupon can be used.";
  return isNew && expiresOn < today ? "The last day must be today or later." : null;
}

/**
 * Returns { field: message } for every invalid field (empty object when valid).
 * `today` is "YYYY-MM-DD"; a new coupon must not already be expired.
 */
export function validateCouponForm(values, { isNew, today }) {
  const errors = {
    code: CODE_PATTERN.test(values.code.trim()) ? null : "Code must be 3 to 20 letters or digits.",
    type: COUPON_TYPE_LABELS[values.type] ? null : "Choose percent or fixed amount.",
    value: valueError(values.type, values.value),
    minOrder: minOrderError(values.minOrder),
    expiresOn: expiryError(values.expiresOn, { isNew, today }),
  };
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message !== null));
}
