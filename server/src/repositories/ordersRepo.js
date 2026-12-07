// All SQL for orders, their items and their status history. Maps rows to the Order object
// of the API contract. Writes here do not open a transaction: the order service does that,
// so that stock, order, items and history are saved together or not at all.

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

    /** Moves the order from one status to another. False when it is no longer in "from". */
    updateStatus(id, from, to) {
      return updateStatusRow.run(to, id, from).changes === 1;
    },
  };
}
