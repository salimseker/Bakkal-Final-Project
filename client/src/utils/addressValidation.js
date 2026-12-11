// Client-side checks for the address form, with the same limits as the server
// (API.md "Validation limits"). Returns { field: message } for invalid fields.

import { ADDRESS_LIMITS } from "./constants.js";

const LABELS = Object.freeze({
  title: "Title",
  city: "City",
  district: "District",
  fullAddress: "Address",
});

function checkLength(field, value) {
  const { min, max } = ADDRESS_LIMITS[field];
  const trimmed = value.trim();
  if (!trimmed) return `${LABELS[field]} is required.`;
  if (trimmed.length < min) return `${LABELS[field]} must be at least ${min} characters.`;
  if (trimmed.length > max) return `${LABELS[field]} must be at most ${max} characters.`;
  return null;
}

export function validateAddress(fields) {
  return Object.fromEntries(
    Object.keys(LABELS)
      .map((field) => [field, checkLength(field, fields[field] ?? "")])
      .filter(([, message]) => message),
  );
}

/** Trimmed copy of the form values, ready to send. */
export function cleanAddress(fields) {
  return {
    title: fields.title.trim(),
    city: fields.city.trim(),
    district: fields.district.trim(),
    fullAddress: fields.fullAddress.trim(),
    isDefault: Boolean(fields.isDefault),
  };
}
