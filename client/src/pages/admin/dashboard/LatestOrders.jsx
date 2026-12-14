// The five newest orders on the dashboard, with a link to the full list.

import { Link } from "react-router";
import { listAdminOrders } from "../../../api/admin/orders.js";
import DataTable from "../../../components/admin/DataTable.jsx";
import { ErrorMessage } from "../../../components/ui/index.js";
import { useApi } from "../../../hooks/useApi.js";
import { buildOrderColumns } from "../orders/orderColumns.jsx";

const LATEST_ORDERS_COUNT = 5;
// The dashboard only shows the orders; status changes happen on the Orders page.
const COLUMNS = buildOrderColumns({ pendingId: null, onMove: () => {} }).filter((column) => column.key !== "actions");

export default function LatestOrders() {
  const orders = useApi((signal) => listAdminOrders({ page: 1, limit: LATEST_ORDERS_COUNT }, { signal }), []);

  return (
    <section className="dashboard__section stack" aria-labelledby="latest-orders-title">
      <div className="dashboard__section-head">
        <h2 id="latest-orders-title">Latest orders</h2>
        <Link to="/admin/orders">View all orders</Link>
      </div>
      {orders.error ? (
        <ErrorMessage title="Could not load the latest orders" message={orders.error.message} onRetry={orders.reload} />
      ) : (
        <DataTable
          caption="Latest orders"
          columns={COLUMNS}
          rows={orders.data ?? []}
          isLoading={orders.isLoading}
          loadingRowCount={LATEST_ORDERS_COUNT}
          emptyMessage="No orders yet. They appear here as soon as customers check out."
        />
      )}
    </section>
  );
}
