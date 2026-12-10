import { describe, expect, test } from "vitest";
import {
  EMPTY_PRODUCT_FORM,
  formValuesToPayload,
  kurusToLiraText,
  parseLira,
  productToFormValues,
  validateProductForm,
} from "./productFormValues.js";

const VALID_FORM = {
  ...EMPTY_PRODUCT_FORM,
  name: " Whole Milk 1 L ",
  categoryId: "2",
  unit: "litre",
  price: "49,90",
  discountPrice: "42.50",
  stock: "34",
};

const PRODUCT = {
  id: 17,
  name: "Whole Milk 1 L",
  brand: null,
  barcode: "8690000000017",
  description: null,
  imageUrl: null,
  unit: "litre",
  price: 4990,
  discountPrice: null,
  stock: 34,
  lowStockThreshold: 10,
  isActive: false,
  category: { id: 2, name: "Dairy & Eggs", slug: "dairy-eggs" },
};

describe("parseLira and kurusToLiraText", () => {
  test("read a comma or a dot and turn lira into whole kuruş", () => {
    expect(parseLira("42,50")).toBe(4250);
    expect(parseLira(" 42.5 ")).toBe(4250);
    expect(parseLira("0.29")).toBe(29);
    expect(parseLira("12")).toBe(1200);
  });

  test("reject anything that is not an amount with at most two decimals", () => {
    expect(parseLira("")).toBeNull();
    expect(parseLira("-1")).toBeNull();
    expect(parseLira("1.999")).toBeNull();
    expect(parseLira("12 TL")).toBeNull();
  });

  test("shows kuruş as lira with two decimals", () => {
    expect(kurusToLiraText(4990)).toBe("49.90");
  });
});

describe("productToFormValues and formValuesToPayload", () => {
  test("turn a product into input text and back into the same API values", () => {
    const values = productToFormValues(PRODUCT);

    expect(values).toMatchObject({ price: "49.90", discountPrice: "", categoryId: "2", stock: "34", isActive: false });
    expect(formValuesToPayload(values)).toEqual({
      name: "Whole Milk 1 L",
      categoryId: 2,
      unit: "litre",
      price: 4990,
      discountPrice: null,
      stock: 34,
      lowStockThreshold: 10,
      isActive: false,
      barcode: "8690000000017",
      brand: null,
      description: null,
      imageUrl: null,
    });
  });

  test("trims text and sends kuruş", () => {
    expect(formValuesToPayload(VALID_FORM)).toMatchObject({ name: "Whole Milk 1 L", price: 4990, discountPrice: 4250 });
  });
});

describe("validateProductForm", () => {
  test("accepts a complete form", () => {
    expect(validateProductForm(VALID_FORM)).toEqual({});
  });

  test("lists every required field of an empty form", () => {
    expect(Object.keys(validateProductForm(EMPTY_PRODUCT_FORM)).sort()).toEqual(
      ["categoryId", "name", "price", "stock", "unit"].sort(),
    );
  });

  test("needs the discount to be lower than the price", () => {
    expect(validateProductForm({ ...VALID_FORM, discountPrice: "49.90" })).toEqual({
      discountPrice: "Discount price must be lower than the price.",
    });
  });

  test("checks the barcode, the image URL and the number limits", () => {
    const errors = validateProductForm({
      ...VALID_FORM,
      barcode: "1234",
      imageUrl: "ftp://example.com/milk.png",
      stock: "100001",
      lowStockThreshold: "1.5",
      price: "100000.01",
    });

    expect(Object.keys(errors).sort()).toEqual(["barcode", "imageUrl", "lowStockThreshold", "price", "stock"]);
  });
});
