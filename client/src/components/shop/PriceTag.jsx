// Price of a product. With a discount the old price is crossed out next to the
// new one; screen readers hear "Old price" and "Sale price" instead of the styling.
//   <PriceTag price={4990} discountPrice={4250} unit="litre" />
// size: "md" (cards) | "lg" (product detail)

import { formatMoney } from "../../utils/money.js";
import { PRODUCT_UNIT_LABELS } from "../../utils/constants.js";
import "./PriceTag.css";

export default function PriceTag({ price, discountPrice = null, unit, size = "md" }) {
  const hasDiscount = discountPrice !== null && discountPrice < price;
  const currentPrice = hasDiscount ? discountPrice : price;
  const unitLabel = PRODUCT_UNIT_LABELS[unit];

  return (
    <p className={`price-tag price-tag--${size}`}>
      {hasDiscount && (
        <del className="price-tag__old">
          <span className="visually-hidden">Old price: </span>
          {formatMoney(price)}
        </del>
      )}
      <span className={hasDiscount ? "price-tag__current price-tag__current--sale" : "price-tag__current"}>
        <span className="visually-hidden">{hasDiscount ? "Sale price: " : "Price: "}</span>
        {formatMoney(currentPrice)}
      </span>
      {unitLabel && <span className="price-tag__unit">per {unitLabel}</span>}
    </p>
  );
}
