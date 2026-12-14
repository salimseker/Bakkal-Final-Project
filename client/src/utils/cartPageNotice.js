// Notices that other pages hand to the cart page through the router state:
//   navigate("/cart", { state: { notice: { title, text, items } } })
// The cart page shows them above the cart. Two pages send one:
// checkout (409 OUT_OF_STOCK) and the order page ("Order again").

import { formatMoney } from "./money.js";

/** After 409 OUT_OF_STOCK: one line per product the server listed. */
export function stockProblemsNotice(problems = []) {
  return {
    title: "We could not place your order",
    text: "Some products do not have enough stock. Your cart was checked again: please review it and go to checkout once more.",
    items: problems.map(({ name, requested, available }) => {
      const left = available === 0 ? "none are left" : `only ${available} left`;
      return `${name}: you asked for ${requested}, ${left}.`;
    }),
  };
}

const ORDER_AGAIN_TEXT = {
  UNAVAILABLE: ({ name }) => `${name} is no longer sold, so it was not added.`,
  OUT_OF_STOCK: ({ name }) => `${name} is out of stock, so it was not added.`,
  QUANTITY_REDUCED: ({ name, quantity, requested }) =>
    `Only ${quantity} of ${name} left, so ${quantity} were added instead of ${requested}.`,
  PRICE_CHANGED: ({ name, oldPrice, newPrice }) =>
    `${name} now costs ${formatMoney(newPrice)} (it was ${formatMoney(oldPrice)} in this order).`,
};

/**
 * "Order again": the answer of POST /api/cart/validate for the order's items.
 * @param lines   validation lines ({ productId, requestedQuantity, quantity, product, issues })
 * @param items   the order's items ({ productId, productName, unitPrice, quantity })
 * @param addedCount how many products went into the cart
 */
export function orderAgainNotice(lines, items, addedCount) {
  const itemsById = new Map(items.map((item) => [item.productId, item]));
  const messages = lines.flatMap((line) => {
    const item = itemsById.get(line.productId);
    const facts = {
      name: line.product?.name ?? item?.productName ?? "A product",
      quantity: line.quantity,
      requested: line.requestedQuantity,
      oldPrice: item?.unitPrice,
      newPrice: line.product?.effectivePrice,
    };
    const isRemoved = line.quantity === 0;
    return line.issues
      .filter((issue) => issue in ORDER_AGAIN_TEXT && !(isRemoved && issue === "PRICE_CHANGED"))
      .map((issue) => ORDER_AGAIN_TEXT[issue](facts));
  });

  const added = addedCount === 1 ? "1 product was" : `${addedCount} products were`;
  return {
    title: addedCount > 0 ? "Your order was added to the cart" : "Nothing could be added to the cart",
    text:
      addedCount > 0
        ? `${added} added at today's prices.${messages.length > 0 ? " Please note:" : ""}`
        : "None of the products in this order can be bought right now.",
    items: messages,
  };
}
