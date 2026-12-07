// Product list (/products). Every filter, the sort and the page live in the URL
// (see utils/productFilters.js), so the list can be shared and Back works.
// States: skeleton grid while loading, error with Retry, empty with
// "Clear filters", and the grid with pagination.

import { useMemo, useRef } from "react";
import { useSearchParams } from "react-router";
import { listCategories, listProducts } from "../../api/catalog.js";
import CategoryBar from "../../components/shop/CategoryBar.jsx";
import FilterPanel from "../../components/shop/FilterPanel.jsx";
import ProductGrid from "../../components/shop/ProductGrid.jsx";
import { Button, EmptyState, ErrorMessage, Field, Pagination } from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import { DEFAULT_PAGE_SIZE, PRODUCT_SORTS } from "../../utils/constants.js";
import {
  EMPTY_FILTERS,
  hasActiveFilters,
  parseFilters,
  toApiQuery,
  toSearchParams,
  updateFilters,
} from "../../utils/productFilters.js";
import "./ProductListPage.css";

function pageTitle(filters, categories) {
  if (filters.q) return `Results for “${filters.q}”`;
  const category = categories.find((item) => item.slug === filters.category);
  return category ? category.name : "Products";
}

function countText({ isLoading, error, meta }) {
  if (isLoading) return "Loading products…";
  if (error || !meta) return "";
  return meta.total === 1 ? "1 product" : `${meta.total} products`;
}

function EmptyResults({ meta, filters, onClear, onFirstPage }) {
  if (meta?.total > 0) {
    return (
      <EmptyState
        title="This page is empty"
        description="The list is shorter than this page number."
        action={<Button variant="secondary" onClick={onFirstPage}>Go to the first page</Button>}
      />
    );
  }
  if (hasActiveFilters(filters)) {
    return (
      <EmptyState
        icon="🔍"
        title="No products match your filters"
        description="Try another category or price range, or clear the filters."
        action={<Button variant="secondary" onClick={onClear}>Clear filters</Button>}
      />
    );
  }
  return <EmptyState icon="🛒" title="No products yet" description="Please come back soon." />;
}

export default function ProductListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryKey = searchParams.toString();
  const filters = useMemo(() => parseFilters(new URLSearchParams(queryKey)), [queryKey]);
  const headingRef = useRef(null);

  const products = useApi((signal) => listProducts(toApiQuery(filters), { signal }), [queryKey]);
  const categories = useApi((signal) => listCategories({ signal }), []);
  const categoryList = categories.data ?? [];

  function applyFilters(nextFilters) {
    setSearchParams(toSearchParams(nextFilters));
  }

  // A category chip keeps the other filters and goes back to page 1.
  function categoryLink(slug) {
    const query = toSearchParams(updateFilters(filters, { category: slug })).toString();
    return query ? `/products?${query}` : "/products";
  }

  function handleChange(changes) {
    applyFilters(updateFilters(filters, changes));
  }

  function handleClear() {
    applyFilters({ ...EMPTY_FILTERS, sort: filters.sort });
  }

  function handlePageChange(page) {
    applyFilters(updateFilters(filters, { page }));
    // Move focus (and the view) back to the top of the new page.
    headingRef.current?.focus();
  }

  const { data, meta, error, isLoading } = products;
  const productList = data ?? [];

  function handleRetry() {
    products.reload();
    // When the server was down, the categories failed too: load them again.
    if (categories.error) categories.reload();
  }

  function renderResults() {
    if (error) {
      return <ErrorMessage title="Could not load products" message={error.message} onRetry={handleRetry} />;
    }
    if (isLoading) return <ProductGrid isLoading skeletonCount={DEFAULT_PAGE_SIZE} />;
    if (productList.length === 0) {
      return (
        <EmptyResults meta={meta} filters={filters} onClear={handleClear} onFirstPage={() => handlePageChange(1)} />
      );
    }
    return <ProductGrid products={productList} />;
  }

  return (
    <div className="container product-list">
      <h1 ref={headingRef} tabIndex={-1} className="product-list__title">
        {pageTitle(filters, categoryList)}
      </h1>

      <CategoryBar
        categories={categoryList}
        activeSlug={filters.category}
        isLoading={categories.isLoading}
        linkTo={categoryLink}
      />

      <div className="product-list__layout">
        <aside className="product-list__filters">
          <FilterPanel
            filters={filters}
            categories={categoryList}
            hasCategoryError={Boolean(categories.error)}
            onChange={handleChange}
            onClear={handleClear}
          />
        </aside>

        <section className="product-list__results" aria-label="Products" aria-busy={isLoading}>
          <div className="product-list__toolbar">
            <p className="product-list__count" role="status">
              {countText(products)}
            </p>
            <Field
              as="select"
              label="Sort by"
              className="product-list__sort"
              value={filters.sort}
              onChange={(event) => handleChange({ sort: event.target.value })}
            >
              {PRODUCT_SORTS.map((sort) => (
                <option key={sort.value} value={sort.value}>
                  {sort.label}
                </option>
              ))}
            </Field>
          </div>

          {renderResults()}

          {!isLoading && !error && meta && productList.length > 0 && (
            <Pagination page={meta.page} totalPages={meta.totalPages} onChange={handlePageChange} />
          )}
        </section>
      </div>
    </div>
  );
}
