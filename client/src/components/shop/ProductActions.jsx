// Buy box on the product detail page: the cart control ("Add to cart", then a
// quantity stepper) and the favorite button. Out-of-stock products cannot be
// added.
// TODO(day 8): save the favorite with api/account.js.

import { useLocation, useNavigate } from "react-router";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { Button } from "../ui/index.js";
import AddToCart from "./AddToCart.jsx";
import "./ProductActions.css";

export default function ProductActions({ product }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const isOutOfStock = product.stock <= 0;

  function handleFavorite() {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname)}`);
      return;
    }
    toast.info("Favorites are coming soon.");
  }

  return (
    <div className="product-actions">
      {isOutOfStock ? (
        <p className="product-actions__out">This product is out of stock right now.</p>
      ) : (
        <AddToCart product={product} size="lg" />
      )}

      <Button variant="secondary" onClick={handleFavorite} aria-pressed={false}>
        <span aria-hidden="true">♡</span> Add to favorites
      </Button>
    </div>
  );
}
