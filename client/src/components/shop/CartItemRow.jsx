// One line of the cart page: image, name (link), unit price, quantity
// stepper, line total and a Remove button. Removing (with the button or the
// stepper at 1) calls onRemove, so the page can move the focus.

import { Link } from "react-router";
import { maxQuantityFor, useCartStore } from "../../store/cartStore.js";
import { formatMoney } from "../../utils/money.js";
import ProductImage from "./ProductImage.jsx";
import QuantityStepper from "./QuantityStepper.jsx";
import "./CartItemRow.css";

export default function CartItemRow({ item, onRemove }) {
  const setQuantity = useCartStore((state) => state.setQuantity);
  const detailPath = `/products/${item.productId}`;

  return (
    <li className="cart-item">
      <Link to={detailPath} className="cart-item__image" tabIndex={-1} aria-hidden="true">
        <ProductImage src={item.imageUrl} alt={item.name} />
      </Link>

      <div className="cart-item__info">
        <h2 className="cart-item__name">
          <Link to={detailPath}>{item.name}</Link>
        </h2>
        <p className="cart-item__unit-price">
          {formatMoney(item.price)} <span className="cart-item__each">each</span>
        </p>
      </div>

      <div className="cart-item__controls">
        <QuantityStepper
          value={item.quantity}
          max={maxQuantityFor(item.stock)}
          itemName={item.name}
          size="sm"
          onChange={(quantity) =>
            quantity > 0 ? setQuantity(item.productId, quantity) : onRemove(item)
          }
        />
        <button type="button" className="cart-item__remove" onClick={() => onRemove(item)}>
          Remove{" "}
          <span className="visually-hidden">{item.name}</span>
        </button>
      </div>

      <p className="cart-item__total">
        <span className="visually-hidden">Line total: </span>
        {formatMoney(item.price * item.quantity)}
      </p>
    </li>
  );
}
