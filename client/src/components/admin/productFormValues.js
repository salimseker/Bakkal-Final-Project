// Pure helpers of the product form: empty values, Product → form values,
// form values → request body, and client checks that mirror the server
// (API.md "Validation limits"). Prices are typed in lira and sent in kuruş.

import { PRODUCT_UNIT_LABELS } from "../../utils/constants.js";
import { MAX_STOCK } from "./parseStock.js";

export const PRODUCT_UNITS = Object.freeze(Object.keys(PRODUCT_UNIT_LABELS));
export const PRODUCT_NAME_MIN_LENGTH = 2;
export const PRODUCT_NAME_MAX_LENGTH = 100;
export const BRAND_MAX_LENGTH = 60;
export const DESCRIPTION_MAX_LENGTH = 2000;
export const IMAGE_URL_MAX_LENGTH = 500;
export const MAX_PRICE_KURUS = 10_000_000;
export const MAX_LOW_STOCK_THRESHOLD = 1000;
export const DEFAULT_LOW_STOCK_THRESHOLD = 10;

const KURUS_PER_LIRA = 100;
const LIRA_PATTERN = /^\d+([.,]\d{1,2})?$/;
const WHOLE_NUMBER_PATTERN = /^\d+$/;
const BARCODE_PATTERN = /^\d{8,14}$/;

/** Field names in the order they appear on the form (first error gets focus). */
export const PRODUCT_FIELD_ORDER = Object.freeze([
  "name",
  "brand",
  "categoryId",
  "unit",
  "description",
  "price",
  "discountPrice",
  "stock",
  "lowStockThreshold",
  "barcode",
  "imageUrl",
]);

export const EMPTY_PRODUCT_FORM = Object.freeze({
  name: "",
  brand: "",
  categoryId: "",
  unit: "",
  description: "",
  price: "",
  discountPrice: "",
  stock: "",
  lowStockThreshold: String(DEFAULT_LOW_STOCK_THRESHOLD),
  barcode: "",
  imageUrl: "",
  isActive: true,
});

/** "42,50" or "42.50" → 4250; null when the text is not a lira amount with at most 2 decimals. */
export function parseLira(text) {
  const trimmed = text.trim();
  if (!LIRA_PATTERN.test(trimmed)) return null;
  return Math.round(Number(trimmed.replace(",", ".")) * KURUS_PER_LIRA);
}

/** 4250 → "42.50" (the value shown in a lira input). */
export function kurusToLiraText(kurus) {
  return (kurus / KURUS_PER_LIRA).toFixed(2);
}

function parseWholeNumber(text) {
  const trimmed = text.trim();
  return WHOLE_NUMBER_PATTERN.test(trimmed) ? Number(trimmed) : null;
}

export function isHttpUrl(text) {
  try {
    return ["http:", "https:"].includes(new URL(text.trim()).protocol);
  } catch {
    return false;
  }
}

/** Product from the API → strings for the inputs. */
export function productToFormValues(product) {
  return {
    name: product.name,
    brand: product.brand ?? "",
    categoryId: String(product.category.id),
    unit: product.unit,
    description: product.description ?? "",
    price: kurusToLiraText(product.price),
    discountPrice: product.discountPrice === null ? "" : kurusToLiraText(product.discountPrice),
    stock: String(product.stock),
    lowStockThreshold: String(product.lowStockThreshold),
    barcode: product.barcode ?? "",
    imageUrl: product.imageUrl ?? "",
    isActive: product.isActive,
  };
}

function textOrNull(text) {
  const trimmed = text.trim();
  return trimmed === "" ? null : trimmed;
}

/** Valid form values → body of POST / PUT /api/admin/products. */
export function formValuesToPayload(values) {
  return {
    name: values.name.trim(),
    categoryId: Number(values.categoryId),
    unit: values.unit,
    price: parseLira(values.price),
    discountPrice: values.discountPrice.trim() === "" ? null : parseLira(values.discountPrice),
    stock: parseWholeNumber(values.stock),
    lowStockThreshold: parseWholeNumber(values.lowStockThreshold),
    isActive: values.isActive,
    barcode: textOrNull(values.barcode),
    brand: textOrNull(values.brand),
    description: textOrNull(values.description),
    imageUrl: textOrNull(values.imageUrl),
  };
}

function nameError(name) {
  const length = name.trim().length;
  if (length >= PRODUCT_NAME_MIN_LENGTH && length <= PRODUCT_NAME_MAX_LENGTH) return null;
  return `Name must be ${PRODUCT_NAME_MIN_LENGTH}–${PRODUCT_NAME_MAX_LENGTH} characters.`;
}

function priceError(text) {
  const price = parseLira(text);
  if (price === null) return "Enter the price in lira, e.g. 42.50.";
  if (price < 1 || price > MAX_PRICE_KURUS) return "Price must be between ₺0.01 and ₺100,000.";
  return null;
}

function discountError(text, priceText) {
  if (text.trim() === "") return null;
  const discount = parseLira(text);
  if (discount === null || discount < 1) return "Enter the discount price in lira, or leave it empty.";
  const price = parseLira(priceText);
  if (price !== null && discount >= price) return "Discount price must be lower than the price.";
  return null;
}

function wholeNumberError(text, label, max) {
  const value = parseWholeNumber(text);
  if (value === null || value > max) return `${label} must be a whole number from 0 to ${max.toLocaleString("en")}.`;
  return null;
}

function optionalTextError(text, label, max) {
  return text.trim().length > max ? `${label} must be at most ${max} characters.` : null;
}

function imageUrlError(text) {
  if (text.trim() === "") return null;
  if (text.trim().length > IMAGE_URL_MAX_LENGTH) return `Image URL must be at most ${IMAGE_URL_MAX_LENGTH} characters.`;
  return isHttpUrl(text) ? null : "Enter a valid http or https URL.";
}

function barcodeError(text) {
  if (text.trim() === "" || BARCODE_PATTERN.test(text.trim())) return null;
  return "Barcode must be 8 to 14 digits.";
}

/** Returns { field: message } for every field that is wrong; {} when the form can be sent. */
export function validateProductForm(values) {
  const errors = {
    name: nameError(values.name),
    brand: optionalTextError(values.brand, "Brand", BRAND_MAX_LENGTH),
    categoryId: values.categoryId === "" ? "Choose a category." : null,
    unit: PRODUCT_UNITS.includes(values.unit) ? null : "Choose a unit.",
    description: optionalTextError(values.description, "Description", DESCRIPTION_MAX_LENGTH),
    price: priceError(values.price),
    discountPrice: discountError(values.discountPrice, values.price),
    stock: wholeNumberError(values.stock, "Stock", MAX_STOCK),
    lowStockThreshold: wholeNumberError(values.lowStockThreshold, "Low-stock limit", MAX_LOW_STOCK_THRESHOLD),
    barcode: barcodeError(values.barcode),
    imageUrl: imageUrlError(values.imageUrl),
  };
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message !== null));
}
