// Turns the answer of POST /api/cart/validate into one readable notice per
// issue, so the customer sees exactly what changed in their cart.

import { formatMoney } from "./money.js";

const NOTICE_TEXT = {
  PRICE_CHANGED: ({ name, oldPrice, newPrice }) =>
    `The price of ${name} changed from ${formatMoney(oldPrice)} to ${formatMoney(newPrice)}.`,
  QUANTITY_REDUCED: ({ name, requested, quantity }) =>
    `Only ${quantity} of ${name} left, so the quantity went from ${requested} to ${quantity}.`,
  OUT_OF_STOCK: ({ name }) => `${name} is out of stock and was removed from your cart.`,
  UNAVAILABLE: ({ name }) => `${name} is no longer sold and was removed from your cart.`,
};

/**
 * @param validatedItems lines of the validation answer
 * @param previousItems  cart store lines before the answer (for names and old prices)
 * @returns {{ id: string, issue: string, text: string }[]}
 */
export function cartNotices(validatedItems, previousItems) {
  const previousById = new Map(previousItems.map((item) => [item.productId, item]));

  return validatedItems.flatMap((line) => {
    const previous = previousById.get(line.productId);
    const facts = {
      name: line.product?.name ?? previous?.name ?? "A product",
      oldPrice: previous?.price,
      newPrice: line.product?.effectivePrice,
      requested: line.requestedQuantity,
      quantity: line.quantity,
    };
    // A removed line needs no price notice: it is gone either way.
    const isRemoved = line.quantity === 0;
    return line.issues
      .filter((issue) => issue in NOTICE_TEXT && !(isRemoved && issue === "PRICE_CHANGED"))
      .map((issue) => ({ id: `${line.productId}-${issue}`, issue, text: NOTICE_TEXT[issue](facts) }));
  });
}
