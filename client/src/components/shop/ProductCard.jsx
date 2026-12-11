// One product in a grid: image, category, name (link to the detail page), brand,
// price with discount, stock status, the favorite heart and the cart control.

import { Link } from "react-router";
import { Badge, Card } from "../ui/index.js";
import AddToCart from "./AddToCart.jsx";
import FavoriteButton from "./FavoriteButton.jsx";
import PriceTag from "./PriceTag.jsx";
import ProductImage from "./ProductImage.jsx";
import StockBadge from "./StockBadge.jsx";
import { discountPercent } from "./productDisplay.js";
import "./ProductCard.css";

export default function ProductCard({ product }) {
  const detailPath = `/products/${product.id}`;
  const percentOff = discountPercent(product.price, product.discountPrice);

  return (
    <Card as="article" padding="none" className="product-card">
      {/* The name link below is the one keyboard and screen-reader users get;
          the image link is a bigger click target for mouse and touch. */}
      <div className="product-card__media">
        <Link to={detailPath} className="product-card__image-link" tabIndex={-1} aria-hidden="true">
          <ProductImage src={product.imageUrl} alt={product.name} />
          {percentOff > 0 && (
            <Badge tone="danger" className="product-card__sale">
              {percentOff}% off
            </Badge>
          )}
        </Link>
        <FavoriteButton product={product} />
      </div>

      <div className="product-card__body">
        {product.category && <p className="product-card__category">{product.category.name}</p>}
        <h3 className="product-card__name">
          <Link to={detailPath}>{product.name}</Link>
        </h3>
        {product.brand && <p className="product-card__brand">{product.brand}</p>}
        <div className="product-card__footer">
          <PriceTag price={product.price} discountPrice={product.discountPrice} unit={product.unit} />
          <StockBadge stockStatus={product.stockStatus} stock={product.stock} />
          <AddToCart product={product} size="sm" />
        </div>
      </div>
    </Card>
  );
}
