// Home page (/): welcome banner, category tiles, "On sale" and "New products".
// Each section loads on its own, so one failing section does not hide the others.

import { Link } from "react-router";
import { listCategories } from "../../api/catalog.js";
import CategoryTiles from "../../components/shop/CategoryTiles.jsx";
import ProductRow from "../../components/shop/ProductRow.jsx";
import { EmptyState, ErrorMessage, buttonClassName } from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import { FREE_DELIVERY_THRESHOLD } from "../../utils/constants.js";
import { formatMoney } from "../../utils/money.js";
import "./HomePage.css";

const HOME_ROW_SIZE = 8;
const ON_SALE_QUERY = Object.freeze({ onSale: true, limit: HOME_ROW_SIZE });
const NEWEST_QUERY = Object.freeze({ sort: "newest", limit: HOME_ROW_SIZE });

function CategorySection() {
  const { data, error, isLoading, reload } = useApi((signal) => listCategories({ signal }), []);
  const categories = data ?? [];

  function renderContent() {
    if (error) return <ErrorMessage title="Could not load categories" message={error.message} onRetry={reload} />;
    if (!isLoading && categories.length === 0) return <EmptyState title="No categories yet." />;
    return <CategoryTiles categories={categories} isLoading={isLoading} />;
  }

  return (
    <section className="home__section" aria-labelledby="home-categories-title" aria-busy={isLoading}>
      <h2 id="home-categories-title" className="home__section-title">
        Shop by category
      </h2>
      {renderContent()}
    </section>
  );
}

export default function HomePage() {
  return (
    <div className="container home">
      <section className="home__hero">
        <h1 className="home__title">Welcome to Bakkal</h1>
        <p className="home__intro">
          Your neighborhood market online. Fresh groceries at your door, free delivery from{" "}
          {formatMoney(FREE_DELIVERY_THRESHOLD)}.
        </p>
        <Link to="/products" className={buttonClassName({ size: "lg" })}>
          Browse all products
        </Link>
      </section>

      <CategorySection />

      <ProductRow
        title="On sale"
        seeAllTo="/products?onSale=true"
        query={ON_SALE_QUERY}
        emptyText="Nothing is on sale right now."
      />

      <ProductRow
        title="New products"
        seeAllTo="/products"
        query={NEWEST_QUERY}
        emptyText="No products yet. Please come back soon."
      />
    </div>
  );
}
