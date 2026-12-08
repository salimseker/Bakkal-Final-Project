// All SQL for the dashboard numbers. Cancelled orders never count as sales. Time limits are
// UTC ISO strings in the same format as created_at, so they can be compared as text.

export function createStatsRepo(db) {
  const selectSales = db.prepare(
    `SELECT COALESCE(SUM(total), 0) AS revenue, COUNT(*) AS orders
     FROM orders
     WHERE status != 'cancelled' AND created_at >= ? AND created_at < ?`,
  );
  const selectSalesPerDay = db.prepare(
    `SELECT date(created_at, ?) AS day, SUM(total) AS revenue, COUNT(*) AS orders
     FROM orders
     WHERE status != 'cancelled' AND created_at >= ? AND created_at < ?
     GROUP BY day`,
  );
  const selectTopProducts = db.prepare(
    `SELECT p.id AS productId, p.name, SUM(i.quantity) AS unitsSold
     FROM order_items i
     JOIN orders o ON o.id = i.order_id
     JOIN products p ON p.id = i.product_id
     WHERE o.status != 'cancelled' AND o.created_at >= ? AND o.created_at < ?
     GROUP BY p.id
     ORDER BY unitsSold DESC, p.id ASC
     LIMIT ?`,
  );
  const selectWaiting = db.prepare("SELECT COUNT(*) AS n FROM orders WHERE status IN ('received', 'preparing')");
  const selectLowStock = db.prepare(
    "SELECT COUNT(*) AS n FROM products WHERE is_active = 1 AND stock <= low_stock_threshold",
  );

  return {
    /** Revenue and number of orders placed in [from, to). */
    sales(from, to) {
      return selectSales.get(from, to);
    },

    /** Like sales(), one row per day that has orders. utcOffset such as "+3 hours" sets the day border. */
    salesPerDay(from, to, utcOffset) {
      return selectSalesPerDay.all(utcOffset, from, to);
    },

    topProducts(from, to, limit) {
      return selectTopProducts.all(from, to, limit);
    },

    countWaitingOrders() {
      return selectWaiting.get().n;
    },

    countLowStockProducts() {
      return selectLowStock.get().n;
    },
  };
}
