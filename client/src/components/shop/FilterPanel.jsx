// Filters of the product list: category, on sale, in stock and price range.
// The panel only reports changes; the page writes them to the URL.
// Below 900 px the filters fold away behind a "Show filters" button.
//   <FilterPanel filters={filters} categories={categories} onChange={(changes) => …}
//                onClear={clearFilters} />

import { useId, useState } from "react";
import { Button, Field } from "../ui/index.js";
import { hasActiveFilters } from "../../utils/productFilters.js";
import PriceRangeForm from "./PriceRangeForm.jsx";
import "./FilterPanel.css";

function CheckboxFilter({ label, isChecked, onToggle }) {
  return (
    <label className="filter-panel__checkbox">
      <input type="checkbox" checked={isChecked} onChange={(event) => onToggle(event.target.checked)} />
      {label}
    </label>
  );
}

export default function FilterPanel({ filters, categories, hasCategoryError = false, onChange, onClear }) {
  const [isOpen, setIsOpen] = useState(false);
  const titleId = useId();
  const contentId = useId();
  const isFiltered = hasActiveFilters(filters);

  return (
    <section className="filter-panel" aria-labelledby={titleId}>
      <div className="filter-panel__header">
        <h2 id={titleId} className="filter-panel__title">
          Filters
        </h2>
        <button
          type="button"
          className="filter-panel__toggle"
          aria-expanded={isOpen}
          aria-controls={contentId}
          onClick={() => setIsOpen((open) => !open)}
        >
          {isOpen ? "Hide filters" : "Show filters"}
        </button>
      </div>

      <div id={contentId} className={isOpen ? "filter-panel__content filter-panel__content--open" : "filter-panel__content"}>
        <Field
          as="select"
          label="Category"
          value={filters.category}
          onChange={(event) => onChange({ category: event.target.value })}
          hint={hasCategoryError ? "Categories could not be loaded." : undefined}
        >
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category.id} value={category.slug}>
              {category.name}
            </option>
          ))}
        </Field>

        <fieldset className="filter-panel__group">
          <legend className="filter-panel__legend">Show only</legend>
          <CheckboxFilter label="On sale" isChecked={filters.onSale} onToggle={(onSale) => onChange({ onSale })} />
          <CheckboxFilter label="In stock" isChecked={filters.inStock} onToggle={(inStock) => onChange({ inStock })} />
        </fieldset>

        <PriceRangeForm
          key={`${filters.minPrice}-${filters.maxPrice}`}
          minPrice={filters.minPrice}
          maxPrice={filters.maxPrice}
          onApply={onChange}
        />

        {isFiltered && (
          <Button variant="ghost" size="sm" onClick={onClear}>
            Clear filters
          </Button>
        )}
      </div>
    </section>
  );
}
