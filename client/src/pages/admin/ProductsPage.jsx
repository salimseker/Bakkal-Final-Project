// Admin product list: search and filters kept in the URL, pagination, inline
// stock editing and hide / show. Hidden products are listed too.
// With `isLowStockView` it lists only products at or below their low-stock
// limit, lowest stock first (see LowStockPage).

import { Link, useSearchParams } from "react-router";
import { listAdminProducts } from "../../api/admin/products.js";
import { listCategories } from "../../api/catalog.js";
import DataTable from "../../components/admin/DataTable.jsx";
import { Button, ErrorMessage, Pagination, buttonClassName } from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import ProductFiltersBar from "./products/ProductFiltersBar.jsx";
import { buildProductColumns } from "./products/productColumns.jsx";
import {
  DEFAULT_PRODUCT_FILTERS,
  hasActiveFilters,
  readProductFilters,
  writeProductFilters,
} from "./products/productFilters.js";
import { useProductUpdates } from "./products/useProductUpdates.js";
import "./ProductsPage.css";

const PRODUCTS_PAGE_SIZE = 20;
const LOW_STOCK = "low";
const LOAD_ERROR_TITLE = "Could not load products";

function ResultSummary({ meta, rowCount }) {
  if (!meta || rowCount === 0) return null;
  const first = (meta.page - 1) * meta.limit + 1;
  const last = first + rowCount - 1;
  return (
    <p className="products-page__summary">
      Showing {first}–{last} of {meta.total} products
    </p>
  );
}

function emptyMessageFor({ filters, isLowStockView }) {
  if (hasActiveFilters(filters)) return "No products match these filters.";
  return isLowStockView
    ? "Nothing to restock: every product is above its low-stock limit."
    : "No products yet. Add the first one with “New product”.";
}

// The page in the URL no longer exists, e.g. after restocking the last products on it.
function EmptyPageMessage({ onGoToFirstPage }) {
  return (
    <div className="products-page__empty">
      <p>There are no products on this page.</p>
      <Button variant="secondary" size="sm" onClick={onGoToFirstPage}>
        Go to the first page
      </Button>
    </div>
  );
}

function ToolbarActions({ canClear, onClear }) {
  return (
    <>
      {canClear && (
        <Button variant="ghost" onClick={onClear}>
          Clear filters
        </Button>
      )}
      <Link to="/admin/products/new" className={buttonClassName()}>
        New product
      </Link>
    </>
  );
}

export default function ProductsPage({ isLowStockView = false }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlFilters = readProductFilters(searchParams);
  // The low-stock view has a fixed stock level, so the URL cannot change it.
  const filters = isLowStockView ? { ...urlFilters, stock: DEFAULT_PRODUCT_FILTERS.stock } : urlFilters;
  const stock = isLowStockView ? LOW_STOCK : filters.stock;
  const queryKey = searchParams.toString();

  const products = useApi(
    (signal) => listAdminProducts({ ...filters, stock, limit: PRODUCTS_PAGE_SIZE }, { signal }),
    [queryKey, stock],
  );
  const categories = useApi((signal) => listCategories({ signal }), []);
  const { rows, pendingIds, saveStock, toggleVisibility } = useProductUpdates(products.data);

  // Functional update: a debounced search never overwrites a newer filter.
  function updateFilters(changes, { replace = false } = {}) {
    setSearchParams((current) => writeProductFilters(readProductFilters(current), changes), { replace });
  }

  const columns = buildProductColumns({ pendingIds, onSaveStock: saveStock, onToggleVisibility: toggleVisibility });
  const title = isLowStockView ? "Low stock" : "Products";
  const isPastLastPage = rows.length === 0 && products.meta?.total > 0;
  const emptyMessage = isPastLastPage ? (
    <EmptyPageMessage onGoToFirstPage={() => updateFilters({ page: 1 })} />
  ) : (
    emptyMessageFor({ filters, isLowStockView })
  );

  return (
    <div className="products-page stack">
      <h1>{title}</h1>
      {isLowStockView && (
        <p className="products-page__intro">
          Products at or below their low-stock limit, lowest stock first. Type the new stock and save to restock.
        </p>
      )}

      <ProductFiltersBar
        filters={filters}
        onChange={updateFilters}
        categories={categories.data}
        isCategoriesLoading={categories.isLoading}
        categoriesError={categories.error}
        hasStockFilter={!isLowStockView}
        actions={
          <ToolbarActions canClear={hasActiveFilters(filters)} onClear={() => setSearchParams(new URLSearchParams())} />
        }
      />

      <div role="status" aria-live="polite">
        {!products.isLoading && !products.error && <ResultSummary meta={products.meta} rowCount={rows.length} />}
      </div>

      {products.error ? (
        <ErrorMessage title={LOAD_ERROR_TITLE} message={products.error.message} onRetry={products.reload} />
      ) : (
        <DataTable
          caption={title}
          columns={columns}
          rows={rows}
          isLoading={products.isLoading}
          emptyMessage={emptyMessage}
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
