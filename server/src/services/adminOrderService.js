// The store's side of orders: reading every order and moving it through its life cycle:
//
//   received -> preparing -> on_the_way -> delivered
//   received or preparing -> cancelled
//
// A status change happens in ONE database transaction: the new status, the history row (with
// the admin who did it) and, for a cancellation, the returned stock.

import { ApiError } from "../utils/ApiError.js";

const ALLOWED_MOVES = {
  received: ["preparing", "cancelled"],
  preparing: ["on_the_way", "cancelled"],
  on_the_way: ["delivered"],
  delivered: [],
  cancelled: [],
};

function toAdminOrder(order) {
  return { ...order, canCancel: ALLOWED_MOVES[order.status].includes("cancelled") };
}

export function createAdminOrderService({ db, ordersRepo, productsRepo }) {
  function findOrder(orderId) {
    const order = ordersRepo.findForAdmin(orderId);
    if (!order) {
      throw new ApiError(404, "NOT_FOUND", "Order not found.");
    }
    return order;
  }

  const changeStatusTransaction = db.transaction((adminId, orderId, status) => {
    const order = findOrder(orderId);
    const isAllowed =
      ALLOWED_MOVES[order.status].includes(status) && ordersRepo.updateStatus(orderId, order.status, status);
    if (!isAllowed) {
      throw new ApiError(
        409,
        "INVALID_STATUS_CHANGE",
        `An order that is "${order.status}" cannot be changed to "${status}".`,
      );
    }

    if (status === "cancelled") {
      for (const item of order.items) {
        productsRepo.increaseStock(item.productId, item.quantity);
      }
    }
    ordersRepo.insertHistory(orderId, status, adminId);

    return findOrder(orderId);
  });

  return {
    /**
     * @param {{ status?: string, q?: number, page: number, limit: number }} query already validated
     * @returns one page of orders plus the number of orders in every status (not filtered)
     */
    listOrders({ status, q, page, limit }) {
      const { items, total } = ordersRepo.listAll({ status, orderId: q, page, limit });
      return { items, total, statusCounts: ordersRepo.countByStatus() };
    },

    getOrder(orderId) {
      return toAdminOrder(findOrder(orderId));
    },

    changeStatus(adminId, orderId, status) {
      return toAdminOrder(changeStatusTransaction(adminId, orderId, status));
    },
  };
}
