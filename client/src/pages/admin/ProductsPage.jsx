// Admin product list: search and filters kept in the URL, pagination, inline
// stock editing and hide / show. Hidden products are listed too.

import { Link, useSearchParams } from "react-router";
import { listCategories } from "../../api/admin/categories.js";
import { listAdminProducts } from "../../api/admin/products.js";
import DataTable from "../../components/admin/DataTable.jsx";
import { Button, ErrorMessage, Pagination, buttonClassName } from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import ProductFiltersBar from "./products/ProductFiltersBar.jsx";
import { buildProductColumns } from "./products/productColumns.jsx";
import { hasActiveFilters, readProductFilters, writeProductFilters } from "./products/productFilters.js";
import { useProductUpdates } from "./products/useProductUpdates.js";
import "./ProductsPage.css";

const PRODUCTS_PAGE_SIZE = 20;
const LOAD_ERROR_TITLE = "Could not load products";

function ResultSummary({ meta, rowCount }) {
  if (!meta || meta.total === 0) return null;
  const first = (meta.page - 1) * meta.limit + 1;
  const last = first + rowCount - 1;
  return (
    <p className="products-page__summary">
      Showing {first}–{last} of {meta.total} products
    </p>
  );
}

function emptyMessageFor(filters) {
  return hasActiveFilters(filters)
    ? "No products match these filters."
    : "No products yet. Add the first one with “New product”.";
}

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readProductFilters(searchParams);
  const queryKey = searchParams.toString();

  const products = useApi(
    (signal) => listAdminProducts({ ...filters, limit: PRODUCTS_PAGE_SIZE }, { signal }),
    [queryKey],
  );
  const categories = useApi((signal) => listCategories({ signal }), []);
  const { rows, pendingIds, saveStock, toggleVisibility } = useProductUpdates(products.data);

  // Functional update: a debounced search never overwrites a newer filter.
  function updateFilters(changes, { replace = false } = {}) {
    setSearchParams((current) => writeProductFilters(readProductFilters(current), changes), { replace });
  }

  const columns = buildProductColumns({ pendingIds, onSaveStock: saveStock, onToggleVisibility: toggleVisibility });
  const toolbarActions = (
    <>
      {hasActiveFilters(filters) && (
        <Button variant="ghost" onClick={() => setSearchParams(new URLSearchParams())}>
          Clear filters
        </Button>
      )}
      <Link to="/admin/products/new" className={buttonClassName()}>
        New product
      </Link>
    </>
  );

  return (
    <div className="products-page stack">
      <h1>Products</h1>

      <ProductFiltersBar
        filters={filters}
        onChange={updateFilters}
        categories={categories.data}
        isCategoriesLoading={categories.isLoading}
        categoriesError={categories.error}
        actions={toolbarActions}
      />

      <div role="status" aria-live="polite">
        {!products.isLoading && !products.error && <ResultSummary meta={products.meta} rowCount={rows.length} />}
      </div>

      {products.error ? (
        <ErrorMessage title={LOAD_ERROR_TITLE} message={products.error.message} onRetry={products.reload} />
      ) : (
        <DataTable
          caption="Products"
          columns={columns}
          rows={rows}
          isLoading={products.isLoading}
          emptyMessage={emptyMessageFor(filters)}
        />
      )}

      {products.meta && !products.error && (
        <Pagination
          page={products.meta.page}
          totalPages={products.meta.totalPages}
          onChange={(page) => updateFilters({ page })}
          label="Product pages"
        />
      )}
    </div>
  );
}
