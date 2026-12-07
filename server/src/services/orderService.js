// Placing an order. Everything happens in ONE database transaction: either the stock is
// decreased AND the order, its items and the first history row are saved, or nothing changes.
//
// The client only says what it wants (product ids, quantities, address, payment, coupon, note).
// Prices, names, totals and the discount are always taken from the database; a price sent by
// the client is ignored (the validation schema drops it).
//
// Checks, in this order:
//   1. the address belongs to the user                       -> 404 NOT_FOUND
//   2. every product exists, is active and has enough stock  -> 409 OUT_OF_STOCK (all problems at once)
//   3. the subtotal reaches the minimum order                -> 400 BELOW_MINIMUM_ORDER
//   4. the coupon is valid for the subtotal                  -> 400 COUPON_INVALID
//   5. the stock update itself only succeeds when stock is still enough -> 409 OUT_OF_STOCK

import { MIN_ORDER_AMOUNT } from "../config/businessRules.js";
import { ApiError } from "../utils/ApiError.js";
import { calculateSubtotal, calculateTotals } from "./pricing.js";

const ORDER_STATUS_RECEIVED = "received";

function outOfStock(details) {
  return new ApiError(
    409,
    "OUT_OF_STOCK",
    "Some items are out of stock or not available in the quantity you asked for.",
    details,
  );
}

// The customer can cancel their own order only while it has just been received.
function toCustomerOrder(order) {
  return { ...order, canCancel: order.status === ORDER_STATUS_RECEIVED };
}

export function createOrderService({ db, ordersRepo, productsRepo, addressesRepo, couponService }) {
  // One problem entry per product that cannot be delivered in the requested quantity.
  function findStockProblems(items, productsById) {
    const problems = [];
    for (const item of items) {
      const product = productsById.get(item.productId);
      const available = product ? product.stock : 0;
      if (!product || available < item.quantity) {
        // A hidden or deleted product is "available: 0"; the name is shown when we still know it.
        const name = product?.name ?? productsRepo.findById(item.productId)?.name ?? "Unavailable product";
        problems.push({ productId: item.productId, name, requested: item.quantity, available });
      }
    }
    return problems;
  }

  const placeOrderTransaction = db.transaction((userId, input) => {
    const address = addressesRepo.findOwned(userId, input.addressId);
    if (!address) {
      throw new ApiError(404, "NOT_FOUND", "Address not found.");
    }

    const products = productsRepo.findActiveByIds(input.items.map((item) => item.productId));
    const productsById = new Map(products.map((product) => [product.id, product]));

    const problems = findStockProblems(input.items, productsById);
    if (problems.length > 0) {
      throw outOfStock(problems);
    }

    const lines = input.items.map((item) => {
      const product = productsById.get(item.productId);
      return {
        productId: product.id,
        productName: product.name,
        unitPrice: product.effectivePrice,
        quantity: item.quantity,
      };
    });
    const subtotal = calculateSubtotal(lines);
    if (subtotal < MIN_ORDER_AMOUNT) {
      throw new ApiError(
        400,
        "BELOW_MINIMUM_ORDER",
        `The minimum order is ${(MIN_ORDER_AMOUNT / 100).toFixed(2)} TL.`,
      );
    }

    const coupon = input.couponCode ? couponService.check(input.couponCode, subtotal) : null;
    const totals = calculateTotals({ subtotal, discount: coupon?.discount ?? 0 });

    // Conditional update: it only succeeds while the stock is still enough.
    for (const line of lines) {
      if (!productsRepo.decreaseStock(line.productId, line.quantity)) {
        const current = productsRepo.findById(line.productId);
        throw outOfStock([
          {
            productId: line.productId,
            name: line.productName,
            requested: line.quantity,
            available: current?.stock ?? 0,
          },
        ]);
      }
    }

    const orderId = ordersRepo.insertOrder({
      userId,
      paymentMethod: input.paymentMethod,
      address: {
        title: address.title,
        city: address.city,
        district: address.district,
        fullAddress: address.fullAddress,
      },
      totals,
      couponCode: coupon?.code ?? null,
      note: input.note ?? null,
    });
    for (const line of lines) {
      ordersRepo.insertItem(orderId, line);
    }
    ordersRepo.insertHistory(orderId, ORDER_STATUS_RECEIVED, userId);

    return ordersRepo.findById(orderId);
  });

  return {
    /**
     * @param {number} userId the logged-in customer
     * @param {{ items: { productId: number, quantity: number }[], addressId: number,
     *           paymentMethod: "cash" | "card", couponCode?: string, note?: string|null }} input already validated
     * @returns the Order object (status "received")
     */
    placeOrder(userId, input) {
      return toCustomerOrder(placeOrderTransaction(userId, input));
    },
  };
}
