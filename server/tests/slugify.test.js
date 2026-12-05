import { describe, expect, test } from "vitest";
import { slugify } from "../src/utils/slugify.js";

describe("slugify", () => {
  test.each([
    ["Dairy & Eggs", "dairy-eggs"],
    ["Fruit & Veg", "fruit-veg"],
    ["  Spaced   Out  ", "spaced-out"],
    ["Süt Ürünleri", "sut-urunleri"],
    ["İçecekler", "icecekler"],
    ["ŞEKER ÇAĞI", "seker-cagi"],
    ["Café Crème", "cafe-creme"],
    ["100% Fresh!", "100-fresh"],
    ["!!!", ""],
  ])("%j becomes %j", (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });
});
