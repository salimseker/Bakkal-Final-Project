// Admin order list: status buttons with counts, search by order number, table
// (newest first) and pagination. Filters live in the URL. Each order number
// opens its detail page; "Move to …" moves an order one step forward and
// refreshes the list and the counts.

import { useSearchParams } from "react-router";
import { listAdminOrders } from "../../api/admin/orders.js";
import DataTable from "../../components/admin/DataTable.jsx";
import Toolbar from "../../components/admin/Toolbar.jsx";
import { Button, ErrorMessage, Pagination } from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import OrderSearchForm from "./orders/OrderSearchForm.jsx";
import OrderStatusTabs from "./orders/OrderStatusTabs.jsx";
import { buildOrderColumns } from "./orders/orderColumns.jsx";
import { useOrderStatusChange } from "./orders/useOrderStatusChange.js";
import { DEFAULT_ORDER_FILTERS, readOrderFilters, toOrderQuery, writeOrderFilters } from "./orders/orderFilters.js";
import "./OrdersPage.css";

const ORDERS_PAGE_SIZE = 20;

function emptyMessageFor(filters) {
  if (filters.q) return `No order with number ${filters.q}${filters.status === "all" ? "" : " in this status"}.`;
  if (filters.status !== DEFAULT_ORDER_FILTERS.status) return "No orders in this status.";
  return "No orders yet. They appear here as soon as customers check out.";
}

function ResultSummary({ meta, rowCount }) {
  if (!meta || rowCount === 0) return null;
  const first = (meta.page - 1) * meta.limit + 1;
  return (
    <p className="orders-page__summary">
      Showing {first}–{first + rowCount - 1} of {meta.total} orders
    </p>
  );
}

export default function OrdersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readOrderFilters(searchParams);
  const orders = useApi(
    (signal) => listAdminOrders(toOrderQuery(filters, ORDERS_PAGE_SIZE), { signal }),
    [searchParams.toString()],
  );
  const { pendingId, changeStatus } = useOrderStatusChange({ onChanged: orders.reload });
  const columns = buildOrderColumns({ pendingId, onMove: changeStatus });
  const rows = orders.data ?? [];
  const hasSearch = filters.q !== "";

  function updateFilters(changes) {
    setSearchParams((current) => writeOrderFilters(readOrderFilters(current), changes));
  }

  return (
    <div className="orders-page stack">
      <h1>Orders</h1>

      <OrderStatusTabs
        value={filters.status}
        statusCounts={orders.meta?.statusCounts}
        onChange={(status) => updateFilters({ status })}
      />

      <Toolbar
        actions={
          hasSearch && (
            <Button variant="ghost" onClick={() => updateFilters({ q: "" })}>
              Show all orders
            </Button>
          )
        }
      >
        <OrderSearchForm value={filters.q} onSearch={(q) => updateFilters({ q })} />
      </Toolbar>

      <div role="status" aria-live="polite">
        {!orders.isLoading && !orders.error && <ResultSummary meta={orders.meta} rowCount={rows.length} />}
      </div>

      {orders.error ? (
        <ErrorMessage title="Could not load orders" message={orders.error.message} onRetry={orders.reload} />
      ) : (
        <DataTable
          caption="Orders"
          columns={columns}
          rows={rows}
          // Keep the rows while the list refreshes after a status change.
          isLoading={orders.isLoading && orders.data === null}
          emptyMessage={emptyMessageFor(filters)}
        />
      )}

      {orders.meta && !orders.error && (
        <Pagination
          page={orders.meta.page}
          totalPages={orders.meta.totalPages}
          onChange={(page) => updateFilters({ page })}
          label="Order pages"
        />
      )}
    </div>
  );
}
