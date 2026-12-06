// Responsive grid of product cards, or of grey placeholder cards while loading.
//   <ProductGrid products={products} />
//   <ProductGrid isLoading skeletonCount={12} />
// The caller puts aria-busy on the surrounding region while loading.

import { Card, Skeleton } from "../ui/index.js";
import ProductCard from "./ProductCard.jsx";
import "./ProductGrid.css";

function ProductCardSkeleton() {
  return (
    <Card padding="none" className="product-grid__skeleton">
      <Skeleton shape="rect" height="auto" className="product-grid__skeleton-image" />
      <div className="product-grid__skeleton-body">
        <Skeleton width="40%" />
        <Skeleton count={2} />
        <Skeleton width="50%" height={24} />
      </div>
    </Card>
  );
}

export default function ProductGrid({ products = [], isLoading = false, skeletonCount = 8 }) {
  if (isLoading) {
    return (
      <ul className="product-grid" aria-hidden="true">
        {Array.from({ length: skeletonCount }, (_, index) => (
          <li key={index}>
            <ProductCardSkeleton />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <ul className="product-grid">
      {products.map((product) => (
        <li key={product.id}>
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}
