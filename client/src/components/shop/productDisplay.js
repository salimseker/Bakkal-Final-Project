// Small display helpers shared by the product card, price tag and stock badge.

import { STOCK_STATUS } from "../../utils/constants.js";

/** Whole percent saved, e.g. (4990, 4250) → 15; 0 without a discount. */
export function discountPercent(price, discountPrice) {
  if (discountPrice === null || discountPrice === undefined) return 0;
  if (discountPrice >= price || price <= 0) return 0;
  return Math.round(((price - discountPrice) / price) * 100);
}

/** Text for a stock status, e.g. ("low", 3) → "Only 3 left". */
export function stockLabel(stockStatus, stock) {
  if (stockStatus === STOCK_STATUS.OUT) return "Out of stock";
  if (stockStatus === STOCK_STATUS.LOW) return `Only ${stock} left`;
  return "In stock";
}
