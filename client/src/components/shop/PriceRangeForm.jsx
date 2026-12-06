// Min / max price inputs in lira. The filter changes only on "Apply", so the
// list does not reload on every key press.
//   <PriceRangeForm minPrice={20} maxPrice={null} onApply={({ minPrice, maxPrice }) => …} />
// The parent should give it a `key` built from the prices, so the inputs reset
// when the URL changes (Back button, "Clear filters").

import { useState } from "react";
import { Button, Field } from "../ui/index.js";
import { parsePrice } from "../../utils/productFilters.js";

function validate(minText, maxText) {
  const errors = {};
  const minPrice = parsePrice(minText);
  const maxPrice = parsePrice(maxText);
  if (minText.trim() && minPrice === null) errors.minPrice = "Enter a valid amount.";
  if (maxText.trim() && maxPrice === null) errors.maxPrice = "Enter a valid amount.";
  if (minPrice !== null && maxPrice !== null && minPrice > maxPrice) {
    errors.maxPrice = "Max price must be at least the min price.";
  }
  return { errors, minPrice, maxPrice };
}

export default function PriceRangeForm({ minPrice, maxPrice, onApply }) {
  const [minText, setMinText] = useState(minPrice === null ? "" : String(minPrice));
  const [maxText, setMaxText] = useState(maxPrice === null ? "" : String(maxPrice));
  const [errors, setErrors] = useState({});

  function handleSubmit(event) {
    event.preventDefault();
    const result = validate(minText, maxText);
    setErrors(result.errors);
    if (Object.keys(result.errors).length > 0) return;
    onApply({ minPrice: result.minPrice, maxPrice: result.maxPrice });
  }

  return (
    <form className="price-range" onSubmit={handleSubmit} noValidate>
      <fieldset className="filter-panel__group">
        <legend className="filter-panel__legend">Price (₺)</legend>
        <div className="price-range__inputs">
          <Field
            label="Min"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            name="minPrice"
            value={minText}
            onChange={(event) => setMinText(event.target.value)}
            error={errors.minPrice}
          />
          <Field
            label="Max"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            name="maxPrice"
            value={maxText}
            onChange={(event) => setMaxText(event.target.value)}
            error={errors.maxPrice}
          />
        </div>
        <Button type="submit" variant="secondary" size="sm">
          Apply price
        </Button>
      </fieldset>
    </form>
  );
}
