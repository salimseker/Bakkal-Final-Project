// Buy box on the product detail page: quantity, "Add to cart" and the
// favorite button. Out-of-stock products cannot be added.
// TODO(day 6): add to store/cartStore.js and use QuantityStepper.
// TODO(day 8): save the favorite with api/account.js.

import { useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useAuth } from "../../hooks/useAuth.js";
import { useToast } from "../../hooks/useToast.js";
import { MAX_ITEM_QUANTITY, MIN_ITEM_QUANTITY } from "../../utils/constants.js";
import { Button, Field } from "../ui/index.js";
import "./ProductActions.css";

/** Keeps a typed quantity between 1 and the most that can be bought. */
function clampQuantity(value, maxQuantity) {
  const quantity = Math.trunc(Number(value));
  if (!Number.isFinite(quantity) || quantity < MIN_ITEM_QUANTITY) return MIN_ITEM_QUANTITY;
  return Math.min(quantity, maxQuantity);
}

export default function ProductActions({ product }) {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const maxQuantity = Math.min(product.stock, MAX_ITEM_QUANTITY);
  const isOutOfStock = product.stock <= 0;
  const [quantityText, setQuantityText] = useState(String(MIN_ITEM_QUANTITY));

  function handleAddToCart(event) {
    event.preventDefault();
    const quantity = clampQuantity(quantityText, maxQuantity);
    setQuantityText(String(quantity));
    toast.info(`Adding to the cart is coming soon (${quantity} × ${product.name}).`);
  }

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
        <form className="product-actions__form" onSubmit={handleAddToCart}>
          <Field
            label="Quantity"
            type="number"
            inputMode="numeric"
            min={MIN_ITEM_QUANTITY}
            max={maxQuantity}
            step="1"
            className="product-actions__quantity"
            value={quantityText}
            onChange={(event) => setQuantityText(event.target.value)}
            onBlur={() => setQuantityText(String(clampQuantity(quantityText, maxQuantity)))}
          />
          <Button type="submit">
            Add to cart
          </Button>
        </form>
      )}

      <Button variant="secondary" onClick={handleFavorite} aria-pressed={false}>
        <span aria-hidden="true">♡</span> Add to favorites
      </Button>
    </div>
  );
}
