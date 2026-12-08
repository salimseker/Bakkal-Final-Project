// A titled section of products with a "See all" link, loading its own data.
// Used on the home page ("On sale", "New products").
//   <ProductRow title="On sale" seeAllTo="/products?onSale=true"
//               query={{ onSale: true, limit: 8 }} emptyText="Nothing is on sale right now." />
// `query` goes to GET /api/products; keep it a constant (it is compared by value).

import { useId } from "react";
import { Link } from "react-router";
import { listProducts } from "../../api/catalog.js";
import { useApi } from "../../hooks/useApi.js";
import { EmptyState, ErrorMessage } from "../ui/index.js";
import ProductGrid from "./ProductGrid.jsx";
import "./ProductRow.css";

export default function ProductRow({ title, seeAllTo, query, emptyText }) {
  const titleId = useId();
  const queryKey = JSON.stringify(query);
  const { data, error, isLoading, reload } = useApi((signal) => listProducts(query, { signal }), [queryKey]);
  const products = data ?? [];

  function renderContent() {
    if (error) {
      return <ErrorMessage title={`Could not load “${title}”`} message={error.message} onRetry={reload} />;
    }
    if (isLoading) return <ProductGrid isLoading skeletonCount={query.limit ?? 4} />;
    if (products.length === 0) return <EmptyState title={emptyText} />;
    return <ProductGrid products={products} />;
  }

  return (
    <section className="product-row" aria-labelledby={titleId} aria-busy={isLoading}>
      <div className="product-row__header">
        <h2 id={titleId} className="product-row__title">
          {title}
        </h2>
        <Link to={seeAllTo} className="product-row__see-all">
          See all<span className="visually-hidden"> {title.toLowerCase()}</span>
          <span aria-hidden="true"> →</span>
        </Link>
      </div>
      {renderContent()}
    </section>
  );
}
