// Product detail (/products/:id): breadcrumb, image, name, brand, price with
// discount, stock status, buy box, description and up to 4 related products.
// A missing or hidden product (404) gets its own "Product not found" view.

import { Link, useParams } from "react-router";
import { getProduct } from "../../api/catalog.js";
import Breadcrumb from "../../components/shop/Breadcrumb.jsx";
import PriceTag from "../../components/shop/PriceTag.jsx";
import ProductActions from "../../components/shop/ProductActions.jsx";
import ProductGrid from "../../components/shop/ProductGrid.jsx";
import ProductImage from "../../components/shop/ProductImage.jsx";
import StockBadge from "../../components/shop/StockBadge.jsx";
import { discountPercent } from "../../components/shop/productDisplay.js";
import { Badge, EmptyState, ErrorMessage, Skeleton, buttonClassName } from "../../components/ui/index.js";
import { useApi } from "../../hooks/useApi.js";
import "./ProductDetailPage.css";

const NOT_FOUND_STATUS = 404;

function isValidId(id) {
  return /^[1-9]\d*$/.test(id ?? "");
}

function ProductNotFound() {
  return (
    <div className="container stack">
      <h1>Product not found</h1>
      <EmptyState
        icon="🧺"
        title="This product does not exist or is no longer sold"
        description="Have a look at our other products instead."
        action={
          <Link to="/products" className={buttonClassName()}>
            Browse products
          </Link>
        }
      />
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="container product-detail" aria-busy="true">
      <p className="visually-hidden" role="status">
        Loading product…
      </p>
      <Skeleton width={260} />
      <div className="product-detail__main" aria-hidden="true">
        <Skeleton shape="rect" className="product-detail__image-skeleton" />
        <div className="product-detail__info">
          <Skeleton width="30%" />
          <Skeleton height={36} />
          <Skeleton width="40%" />
          <Skeleton width="35%" height={40} />
          <Skeleton width="60%" height={48} />
        </div>
      </div>
    </div>
  );
}

function ProductInfo({ product }) {
  const percentOff = discountPercent(product.price, product.discountPrice);
  return (
    <div className="product-detail__info">
      {product.category && (
        <Link to={`/products?category=${encodeURIComponent(product.category.slug)}`} className="product-detail__category">
          {product.category.name}
        </Link>
      )}
      <h1 className="product-detail__name">{product.name}</h1>
      {product.brand && <p className="product-detail__brand">{product.brand}</p>}

      <div className="product-detail__price">
        <PriceTag price={product.price} discountPrice={product.discountPrice} unit={product.unit} size="lg" />
        {percentOff > 0 && <Badge tone="danger">{percentOff}% off</Badge>}
      </div>
      <StockBadge stockStatus={product.stockStatus} stock={product.stock} />

      <ProductActions key={product.id} product={product} />
    </div>
  );
}

function ProductDetail({ product }) {
  const related = product.related ?? [];
  const breadcrumb = [
    { label: "Home", to: "/" },
    { label: "Products", to: "/products" },
    ...(product.category
      ? [{ label: product.category.name, to: `/products?category=${encodeURIComponent(product.category.slug)}` }]
      : []),
    { label: product.name },
  ];

  return (
    <div className="container product-detail">
      <Breadcrumb items={breadcrumb} />

      <div className="product-detail__main">
        <ProductImage src={product.imageUrl} alt={product.name} className="product-detail__image" />
        <ProductInfo product={product} />
      </div>

      <section className="product-detail__section" aria-labelledby="product-description-title">
        <h2 id="product-description-title">Description</h2>
        <p className="product-detail__description">
          {product.description?.trim() || "No description for this product yet."}
        </p>
      </section>

      {related.length > 0 && (
        <section className="product-detail__section" aria-labelledby="related-products-title">
          <h2 id="related-products-title">You may also like</h2>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}

function LoadedProduct({ id }) {
  const { data: product, error, isLoading, reload } = useApi((signal) => getProduct(id, { signal }), [id]);

  if (error?.status === NOT_FOUND_STATUS) return <ProductNotFound />;
  if (error) {
    return (
      <div className="container stack">
        <h1>Product</h1>
        <ErrorMessage title="Could not load this product" message={error.message} onRetry={reload} />
      </div>
    );
  }
  if (isLoading || !product) return <DetailSkeleton />;
  return <ProductDetail product={product} />;
}

export default function ProductDetailPage() {
  const { id } = useParams();
  // "/products/abc" can never exist: show 404 without asking the server.
  if (!isValidId(id)) return <ProductNotFound />;
  return <LoadedProduct id={id} />;
}
