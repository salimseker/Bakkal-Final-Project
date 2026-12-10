import { beforeEach, describe, expect, test } from "vitest";
import {
  CART_STORAGE_KEY,
  selectCartCount,
  selectIsCartFull,
  selectQuantityOf,
  selectSubtotal,
  useCartStore,
} from "./cartStore.js";

const MILK = {
  id: 17,
  name: "Whole Milk 1 L",
  imageUrl: "https://example.com/milk.jpg",
  price: 4990,
  discountPrice: 4250,
  stock: 3,
};

const BREAD = { id: 4, name: "Bread", imageUrl: null, price: 1500, discountPrice: null, stock: 200 };

const cart = () => useCartStore.getState();

function savedCart() {
  return JSON.parse(localStorage.getItem(CART_STORAGE_KEY));
}

beforeEach(() => {
  localStorage.clear();
  useCartStore.setState({ items: [], couponCode: null });
});

describe("cartStore", () => {
  test("add saves the effective price and the product details", () => {
    cart().add(MILK);
    expect(cart().items).toEqual([
      {
        productId: 17,
        name: "Whole Milk 1 L",
        price: 4250,
        imageUrl: "https://example.com/milk.jpg",
        quantity: 1,
        stock: 3,
      },
    ]);
  });

  test("adding the same product twice raises the quantity of one line", () => {
    cart().add(BREAD);
    cart().add(BREAD, 2);
    expect(cart().items).toHaveLength(1);
    expect(cart().items[0].quantity).toBe(3);
  });

  test("the quantity never goes over the stock or 99", () => {
    cart().add(MILK, 2);
    cart().add(MILK, 5);
    expect(selectQuantityOf(17)(cart())).toBe(3);

    cart().add(BREAD, 150);
    expect(selectQuantityOf(4)(cart())).toBe(99);

    cart().setQuantity(17, 10);
    expect(selectQuantityOf(17)(cart())).toBe(3);
  });

  test("an out-of-stock product is not added", () => {
    cart().add({ ...BREAD, stock: 0 });
    expect(cart().items).toEqual([]);
  });

  test("add never mutates the previous state", () => {
    cart().add(BREAD);
    const before = cart().items;
    const firstLine = before[0];
    cart().add(BREAD);
    expect(before).not.toBe(cart().items);
    expect(firstLine.quantity).toBe(1);
  });

  test("setQuantity changes one line and 0 removes it", () => {
    cart().add(BREAD);
    cart().add(MILK);
    cart().setQuantity(4, 5);
    expect(selectQuantityOf(4)(cart())).toBe(5);
    cart().setQuantity(4, 0);
    expect(cart().items.map((item) => item.productId)).toEqual([17]);
  });

  test("remove and clear (clear also drops the coupon)", () => {
    cart().add(BREAD);
    cart().add(MILK);
    cart().setCouponCode("WELCOME10");
    cart().remove(4);
    expect(cart().items.map((item) => item.productId)).toEqual([17]);
    cart().clear();
    expect(cart().items).toEqual([]);
    expect(cart().couponCode).toBeNull();
  });

  test("the effective price of the API wins when it is sent", () => {
    cart().add({ ...MILK, effectivePrice: 4100 });
    expect(cart().items[0].price).toBe(4100);
  });

  test("a cart holds at most 50 different products", () => {
    for (let id = 1; id <= 51; id += 1) cart().add({ ...BREAD, id });
    expect(cart().items).toHaveLength(50);
    expect(selectIsCartFull(cart())).toBe(true);
    cart().add({ ...BREAD, id: 1 });
    expect(selectQuantityOf(1)(cart())).toBe(2);
  });

  test("count is the number of products and subtotal is in kuruş", () => {
    cart().add(BREAD, 4);
    cart().add(MILK, 2);
    expect(selectCartCount(cart())).toBe(2);
    expect(selectSubtotal(cart())).toBe(4 * 1500 + 2 * 4250);
    expect(selectQuantityOf(99)(cart())).toBe(0);
  });

  test("replaceFromValidation keeps the corrected lines and drops the gone ones", () => {
    cart().add(BREAD, 3);
    cart().add(MILK, 3);
    cart().replaceFromValidation([
      {
        productId: 4,
        requestedQuantity: 3,
        quantity: 2,
        product: { ...BREAD, price: 1600, stock: 2 },
        issues: ["PRICE_CHANGED", "QUANTITY_REDUCED"],
      },
      { productId: 17, requestedQuantity: 3, quantity: 0, product: { ...MILK, stock: 0 }, issues: ["OUT_OF_STOCK"] },
      { productId: 8, requestedQuantity: 1, quantity: 0, product: null, issues: ["UNAVAILABLE"] },
    ]);
    expect(cart().items).toEqual([
      { productId: 4, name: "Bread", price: 1600, imageUrl: null, quantity: 2, stock: 2 },
    ]);
  });

  test("the cart is saved in localStorage under bakkal-cart", () => {
    cart().add(BREAD, 2);
    cart().setCouponCode("WELCOME10");
    expect(savedCart().state).toEqual({ items: cart().items, couponCode: "WELCOME10" });
    expect(savedCart().version).toBe(1);
  });

  test("a saved cart is loaded back and broken lines are dropped", async () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({
        state: {
          items: [
            { productId: 4, name: "Bread", price: 1500, imageUrl: null, quantity: 500, stock: 200 },
            { productId: "x", name: "Broken", price: 1, quantity: 1, stock: 1 },
            { productId: 9, name: "Gone", price: 100, quantity: 1, stock: 0 },
          ],
        },
        version: 1,
      }),
    );
    await useCartStore.persist.rehydrate();
    expect(cart().items).toEqual([
      { productId: 4, name: "Bread", price: 1500, imageUrl: null, quantity: 99, stock: 200 },
    ]);
  });
});
