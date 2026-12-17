// Cells of the admin product table, used by productColumns.jsx.

import { useState } from "react";
import { Link } from "react-router";
import { Badge, Button, buttonClassName } from "../../../components/ui/index.js";
import { formatMoney } from "../../../utils/money.js";

const THUMB_SIZE_PX = 40;

// A picture that is missing or does not load (the image host can be slow or
// down) shows the same placeholder instead of a broken-image icon.
export function ProductThumb({ product }) {
  const [failedUrl, setFailedUrl] = useState(null);

  if (!product.imageUrl || product.imageUrl === failedUrl) {
    return (
      <span className="product-thumb product-thumb--empty" aria-hidden="true">
        🛒
      </span>
    );
  }
  // The name is in the next column, so the picture is decorative here.
  return (
    <img
      className="product-thumb"
      src={product.imageUrl}
      alt=""
      width={THUMB_SIZE_PX}
      height={THUMB_SIZE_PX}
      loading="lazy"
      onError={() => setFailedUrl(product.imageUrl)}
    />
  );
}

export function NameCell({ product }) {
  return (
    <div className="product-name">
      <span className="product-name__title">{product.name}</span>
      {product.brand && <span className="product-name__brand">{product.brand}</span>}
    </div>
  );
}

export function PriceCell({ product }) {
  if (product.discountPrice === null || product.discountPrice === undefined) {
    return formatMoney(product.price);
  }
  return (
    <div className="product-price">
      <del className="product-price__old">
        <span className="visually-hidden">Old price </span>
        {formatMoney(product.price)}
      </del>
      <span className="product-price__now">
        <span className="visually-hidden">Now </span>
        {formatMoney(product.discountPrice)}
      </span>
    </div>
  );
}

export function VisibilityBadge({ product }) {
  return product.isActive ? (
    <Badge tone="success">Visible</Badge>
  ) : (
    <Badge tone="neutral" hasDot>
      Hidden
    </Badge>
  );
}

export function RowActions({ product, isPending, onToggleVisibility }) {
  const visibilityAction = product.isActive ? "Hide" : "Show";
  return (
    <div className="product-actions">
      <Link
        to={`/admin/products/${product.id}/edit`}
        className={buttonClassName({ variant: "secondary", size: "sm" })}
        aria-label={`Edit ${product.name}`}
      >
        Edit
      </Link>
      <Button
        variant="ghost"
        size="sm"
        isLoading={isPending}
        onClick={() => onToggleVisibility(product)}
        aria-label={`${visibilityAction} ${product.name}`}
      >
        {visibilityAction}
      </Button>
    </div>
  );
}
