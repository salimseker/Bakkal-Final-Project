// Inline stock editor for a product row: a number box and "Save" (or Enter).
// Low and out-of-stock levels are shown with a colored box and a text badge,
// never by color alone.
//   <QuickStockForm product={product} isSaving={isSaving} onSave={(product, stock) => ...} />

import { useId, useState } from "react";
import { STOCK_STATUS } from "../../utils/constants.js";
import { Badge, Button, classNames } from "../ui/index.js";
import { MAX_STOCK, parseStock } from "./parseStock.js";
import "./QuickStockForm.css";

const STATUS_BADGES = Object.freeze({
  [STOCK_STATUS.LOW]: { tone: "warning", label: "Low stock" },
  [STOCK_STATUS.OUT]: { tone: "danger", label: "Out of stock" },
});

export default function QuickStockForm({ product, isSaving = false, onSave }) {
  const inputId = useId();
  const statusId = useId();
  const [text, setText] = useState(String(product.stock));
  const [syncedStock, setSyncedStock] = useState(product.stock);

  // Follow the saved value (or a reloaded list) instead of the old typing.
  if (product.stock !== syncedStock) {
    setSyncedStock(product.stock);
    setText(String(product.stock));
  }

  const stock = parseStock(text);
  const isInvalid = stock === null;
  const canSave = !isInvalid && stock !== product.stock;
  const badge = STATUS_BADGES[product.stockStatus];

  function handleSubmit(event) {
    event.preventDefault();
    if (canSave && !isSaving) onSave(product, stock);
  }

  return (
    <form className={classNames("quick-stock", `quick-stock--${product.stockStatus}`)} onSubmit={handleSubmit}>
      <label htmlFor={inputId} className="visually-hidden">
        Stock of {product.name}
      </label>
      <input
        id={inputId}
        className="quick-stock__input"
        type="number"
        inputMode="numeric"
        min={0}
        max={MAX_STOCK}
        step={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        aria-invalid={isInvalid || undefined}
        aria-describedby={badge ? statusId : undefined}
      />
      <Button
        type="submit"
        size="sm"
        variant="secondary"
        disabled={!canSave}
        isLoading={isSaving}
        aria-label={`Save stock of ${product.name}`}
      >
        Save
      </Button>
      {badge && (
        <Badge tone={badge.tone} className="quick-stock__badge">
          <span id={statusId}>{badge.label}</span>
        </Badge>
      )}
    </form>
  );
}
