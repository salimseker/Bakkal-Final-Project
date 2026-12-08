// All SQL for orders, their items and their status history. Maps rows to the Order object
// of the API contract. Writes here do not open a transaction: the order services do that,
// so that stock, order, items and history are saved together or not at all.

import { ORDER_STATUSES } from "../config/businessRules.js";

function toOrderItem(row) {
  return {
    productId: row.product_id,
    productName: row.product_name,
    unitPrice: row.unit_price,
    quantity: row.quantity,
    lineTotal: row.line_total,
  };
}

function toHistoryEntry(row) {
  return { status: row.status, changedAt: row.changed_at };
}

// The list view of an order. itemCount is the number of units, not the number of lines.
function toOrderSummary(row) {
  return {
    id: row.id,
    status: row.status,
    itemCount: row.item_count,
    total: row.total,
    createdAt: row.created_at,
  };
}

// Admin views also say who changed each status (null when that is not recorded).
function toAdminHistoryEntry(row) {
  const changedBy = row.changed_by === null ? null : { id: row.changed_by, name: row.changed_by_name };
  return { ...toHistoryEntry(row), changedBy };
}

function toAdminOrderSummary(row) {
  return { ...toOrderSummary(row), customer: { id: row.user_id, name: row.customer_name } };
}

function toOrder(row, items, history) {
  return {
    id: row.id,
    status: row.status,
    paymentMethod: row.payment_method,
    address: JSON.parse(row.address_snapshot),
    items: items.map(toOrderItem),
    subtotal: row.subtotal,
    discount: row.discount,
    deliveryFee: row.delivery_fee,
    total: row.total,
    couponCode: row.coupon_code,
    note: row.note,
    history: history.map(toHistoryEntry),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createOrdersRepo(db) {
  const insertOrderRow = db.prepare(
    `INSERT INTO orders (user_id, status, payment_method, address_snapshot, subtotal, discount,
                         delivery_fee, total, coupon_code, note)
     VALUES (?, 'received', ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertItemRow = db.prepare(
    `INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertHistoryRow = db.prepare(
    "INSERT INTO order_status_history (order_id, status, changed_by) VALUES (?, ?, ?)",
  );
  const selectOrder = db.prepare("SELECT * FROM orders WHERE id = ?");
  const selectItems = db.prepare("SELECT * FROM order_items WHERE order_id = ? ORDER BY id");
  const selectHistory = db.prepare(
    "SELECT status, changed_at FROM order_status_history WHERE order_id = ? ORDER BY id",
  );

  const selectOwnedOrder = db.prepare("SELECT id FROM orders WHERE id = ? AND user_id = ?");
  // Only changes the row while it still has the status the caller saw.
  const updateStatusRow = db.prepare(
    `UPDATE orders SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE id = ? AND status = ?`,
  );

  const selectCustomer = db.prepare(
    `SELECT u.id, u.name, u.email, u.phone
     FROM orders o JOIN users u ON u.id = o.user_id
     WHERE o.id = ?`,
  );
  const selectAdminHistory = db.prepare(
    `SELECT h.status, h.changed_at, h.changed_by, u.name AS changed_by_name
     FROM order_status_history h LEFT JOIN users u ON u.id = h.changed_by
     WHERE h.order_id = ? ORDER BY h.id`,
  );
  const selectStatusCounts = db.prepare("SELECT status, COUNT(*) AS n FROM orders GROUP BY status");

  function findById(id) {
    const row = selectOrder.get(id);
    return row ? toOrder(row, selectItems.all(id), selectHistory.all(id)) : null;
  }

  return {
    /** Inserts the order row (status "received") and returns its id. */
    insertOrder({ userId, paymentMethod, address, totals, couponCode, note }) {
      const { lastInsertRowid } = insertOrderRow.run(
        userId,
        paymentMethod,
        JSON.stringify(address),
        totals.subtotal,
        totals.discount,
        totals.deliveryFee,
        totals.total,
        couponCode,
        note,
      );
      return Number(lastInsertRowid);
    },

    /** Copies the product name and unit price into the order, so later price changes do not alter it. */
    insertItem(orderId, { productId, productName, unitPrice, quantity }) {
      insertItemRow.run(orderId, productId, productName, unitPrice, quantity, unitPrice * quantity);
    },

    insertHistory(orderId, status, changedBy) {
      insertHistoryRow.run(orderId, status, changedBy);
    },

    /** The Order object with items and history, or null. */
    findById,

    /** Like findById, but null when the order belongs to someone else. */
    findOwned(userId, id) {
      return selectOwnedOrder.get(id, userId) ? findById(id) : null;
    },

    /** One page of a user's orders, newest first, limited to the given statuses. */
    listByUser(userId, { statuses, page, limit }) {
      // One "?" per status; the values themselves are always bound parameters.
      const where = `WHERE o.user_id = ? AND o.status IN (${statuses.map(() => "?").join(", ")})`;
      const params = [userId, ...statuses];

      const { total } = db.prepare(`SELECT COUNT(*) AS total FROM orders o ${where}`).get(...params);
      const rows = db
        .prepare(
          `SELECT o.id, o.status, o.total, o.created_at,
                  (SELECT SUM(i.quantity) FROM order_items i WHERE i.order_id = o.id) AS item_count
           FROM orders o ${where}
           ORDER BY o.created_at DESC, o.id DESC
           LIMIT ? OFFSET ?`,
        )
        .all(...params, limit, (page - 1) * limit);

      return { items: rows.map(toOrderSummary), total };
    },

    /** The Order object as an admin sees it: with the customer and who changed each status. */
    findForAdmin(id) {
      const order = findById(id);
      if (!order) {
        return null;
      }
      return {
        ...order,
        history: selectAdminHistory.all(id).map(toAdminHistoryEntry),
        customer: selectCustomer.get(id),
      };
    },

    /** One page of all orders, newest first, optionally only one status and/or one order number. */
    listAll({ status, orderId, page, limit }) {
      const conditions = [];
      const params = [];
      if (status !== undefined) {
        conditions.push("o.status = ?");
        params.push(status);
      }
      if (orderId !== undefined) {
        conditions.push("o.id = ?");
        params.push(orderId);
      }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

      const { total } = db.prepare(`SELECT COUNT(*) AS total FROM orders o ${where}`).get(...params);
      const rows = db
        .prepare(
          `SELECT o.id, o.status, o.total, o.created_at, o.user_id, u.name AS customer_name,
                  (SELECT SUM(i.quantity) FROM order_items i WHERE i.order_id = o.id) AS item_count
           FROM orders o JOIN users u ON u.id = o.user_id ${where}
           ORDER BY o.created_at DESC, o.id DESC
           LIMIT ? OFFSET ?`,
        )
        .all(...params, limit, (page - 1) * limit);

      return { items: rows.map(toAdminOrderSummary), total };
    },

    /** Number of orders in every status, including the empty ones. */
    countByStatus() {
      const counts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
      for (const row of selectStatusCounts.all()) {
        counts[row.status] = row.n;
      }
      return counts;
    },

    /** Moves the order from one status to another. False when it is no longer in "from". */
    updateStatus(id, from, to) {
      return updateStatusRow.run(to, id, from).changes === 1;
    },
  };
}
