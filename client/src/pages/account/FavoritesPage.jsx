// /favorites (customers only): the saved products as cards, each with its
// heart and cart control. Removing the heart takes the card off the list.
// The list comes from store/favoritesStore.js, loaded by MainLayout.

import { Link } from "react-router";
import ProductGrid from "../../components/shop/ProductGrid.jsx";
import { EmptyState, ErrorMessage, buttonClassName } from "../../components/ui/index.js";
import { useFavoritesStore } from "../../store/favoritesStore.js";
import "./AccountPages.css";

function FavoritesContent({ status, products, error, onRetry }) {
  if (status === "error") {
    return <ErrorMessage title="Could not load your favorites" message={error?.message} onRetry={onRetry} />;
  }
  if (status !== "ready") {
    return (
      <section aria-label="Favorite products" aria-busy="true">
        <p className="visually-hidden" role="status">
          Loading your favorites…
        </p>
        <ProductGrid isLoading skeletonCount={4} />
      </section>
    );
  }
  if (products.length === 0) {
    return (
      <EmptyState
        icon="♡"
        title="No favorites yet"
        description="Tap the heart on a product to keep it here for later."
        action={
          <Link to="/products" className={buttonClassName()}>
            Browse products
          </Link>
        }
      />
    );
  }
  return (
    <section aria-label="Favorite products">
      <ProductGrid products={products} />
    </section>
  );
}

export default function FavoritesPage() {
  const status = useFavoritesStore((state) => state.status);
  const products = useFavoritesStore((state) => state.products);
  const error = useFavoritesStore((state) => state.error);
  const load = useFavoritesStore((state) => state.load);
  const count = products.length;

  return (
    <div className="container account-page">
      <header className="account-page__header">
        <h1 className="account-page__title">Favorites</h1>
        {status === "ready" && count > 0 && (
          <p className="account-page__intro">{count === 1 ? "1 product" : `${count} products`}</p>
        )}
      </header>
      <FavoritesContent status={status} products={products} error={error} onRetry={load} />
    </div>
  );
}
