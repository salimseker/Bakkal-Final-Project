import { describe, expect, test } from "vitest";
import { barcodeInfoToValues, conflictingFields, onlyEmptyFields } from "./barcodeFill.js";

const INFO = { barcode: "8690000000017", name: "Whole Milk", brand: "Example Dairy", quantity: "1 L", imageUrl: null };
const EMPTY = { barcode: "8690000000017", name: "", brand: "", imageUrl: "" };

describe("barcodeInfoToValues", () => {
  test("adds the quantity to the name and leaves out missing fields", () => {
    expect(barcodeInfoToValues(INFO)).toEqual({
      barcode: "8690000000017",
      name: "Whole Milk 1 L",
      brand: "Example Dairy",
    });
  });

  test("does not repeat a quantity that is already in the name", () => {
    expect(barcodeInfoToValues({ ...INFO, name: "Whole Milk 1 l" }).name).toBe("Whole Milk 1 l");
  });

  test("drops the estimated sign from the quantity", () => {
    expect(barcodeInfoToValues({ ...INFO, name: "Nutella", quantity: "400 g e" }).name).toBe("Nutella 400 g");
    expect(barcodeInfoToValues({ ...INFO, name: "Nutella", quantity: "400 g ℮" }).name).toBe("Nutella 400 g");
  });

  test("fills no name when the lookup has none", () => {
    expect(barcodeInfoToValues({ ...INFO, name: null })).not.toHaveProperty("name");
  });
});

describe("conflictingFields and onlyEmptyFields", () => {
  const fills = barcodeInfoToValues(INFO);

  test("finds nothing to ask about when the fields are empty or already equal", () => {
    expect(conflictingFields(EMPTY, fills)).toEqual([]);
    expect(conflictingFields({ ...EMPTY, brand: "Example Dairy" }, fills)).toEqual([]);
  });

  test("lists typed values that would be replaced, and keeps them when asked to", () => {
    const typed = { ...EMPTY, name: "Milk" };

    expect(conflictingFields(typed, fills)).toEqual(["name"]);
    expect(onlyEmptyFields(typed, fills)).toEqual({ brand: "Example Dairy" });
  });
});
