// Stock status of a product as a badge with text (never color alone).
//   <StockBadge stockStatus="low" stock={3} />  →  "Only 3 left"

import { Badge } from "../ui/index.js";
import { STOCK_STATUS } from "../../utils/constants.js";
import { stockLabel } from "./productDisplay.js";

const TONES = Object.freeze({
  [STOCK_STATUS.OUT]: "danger",
  [STOCK_STATUS.LOW]: "warning",
  [STOCK_STATUS.IN_STOCK]: "success",
});

export default function StockBadge({ stockStatus, stock }) {
  return (
    <Badge tone={TONES[stockStatus] ?? "success"} hasDot>
      {stockLabel(stockStatus, stock)}
    </Badge>
  );
}
