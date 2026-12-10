// Buy box on the product detail page: the cart control ("Add to cart", then a
// quantity stepper) and the favorite button. Out-of-stock products cannot be
// added to the cart but can still be a favorite.

import AddToCart from "./AddToCart.jsx";
import FavoriteButton from "./FavoriteButton.jsx";
import "./ProductActions.css";

export default function ProductActions({ product }) {
  const isOutOfStock = product.stock <= 0;

  return (
    <div className="product-actions">
      {isOutOfStock ? (
        <p className="product-actions__out">This product is out of stock right now.</p>
      ) : (
        <AddToCart product={product} size="lg" />
      )}

      <FavoriteButton product={product} variant="full" />
    </div>
  );
}
