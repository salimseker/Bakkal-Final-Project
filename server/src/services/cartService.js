// Checks a guest's cart against the current catalog: the client sends what it remembers,
// the server answers with what is true now (price, stock, availability) and the totals.

import { FREE_DELIVERY_THRESHOLD, MIN_ORDER_AMOUNT } from "../config/businessRules.js";
import { calculateSubtotal, calculateTotals } from "./pricing.js";

function checkLine(requested, product) {
  if (!product) {
    return {
      productId: requested.productId,
      requestedQuantity: requested.quantity,
      quantity: 0,
      product: null,
      issues: ["UNAVAILABLE"],
    };
  }

  const issues = [];
  if (requested.price !== product.effectivePrice) {
    issues.push("PRICE_CHANGED");
  }

  const quantity = Math.min(requested.quantity, product.stock);
  if (quantity === 0) {
    issues.push("OUT_OF_STOCK");
  } else if (quantity < requested.quantity) {
    issues.push("QUANTITY_REDUCED");
  }

  return {
    productId: requested.productId,
    requestedQuantity: requested.quantity,
    quantity,
    product,
    issues,
  };
}

export function createCartService({ productsRepo }) {
  return {
    /**
     * @param {{ productId: number, quantity: number, price: number }[]} items already validated
     */
    validate(items) {
      const products = productsRepo.findActiveByIds(items.map((item) => item.productId));
      const byId = new Map(products.map((product) => [product.id, product]));

      const lines = items.map((item) => checkLine(item, byId.get(item.productId) ?? null));

      // Only lines that can still be bought count; prices are the current ones.
      const subtotal = calculateSubtotal(
        lines
          .filter((line) => line.product)
          .map((line) => ({ unitPrice: line.product.effectivePrice, quantity: line.quantity })),
      );
      const { deliveryFee, total } = calculateTotals({ subtotal });

      return {
        items: lines,
        summary: {
          subtotal,
          deliveryFee,
          total,
          minOrderAmount: MIN_ORDER_AMOUNT,
          freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD,
          meetsMinimum: subtotal >= MIN_ORDER_AMOUNT,
        },
      };
    },
  };
}
