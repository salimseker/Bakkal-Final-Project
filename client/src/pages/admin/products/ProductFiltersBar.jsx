// Filters above the admin product list: search (debounced), category, stock
// level and visibility. Every change goes straight to the URL through
// `onChange(changes, { replace })`.

import { useEffect, useRef, useState } from "react";
import { Field } from "../../../components/ui/index.js";
import Toolbar from "../../../components/admin/Toolbar.jsx";
import { SEARCH_DEBOUNCE_MS, SEARCH_MAX_LENGTH } from "../../../utils/constants.js";
import { ACTIVE_FILTER_OPTIONS, STOCK_FILTER_OPTIONS } from "./productFilters.js";

const CATEGORIES_ERROR = "Could not load categories.";

// Keeps what the admin types locally and writes it to the URL once typing
// pauses. When the URL changes from outside (back button, "Clear filters"),
// the box follows it.
function SearchField({ value, onSearch }) {
  const [text, setText] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const timerRef = useRef(null);

  if (value !== syncedValue) {
    setSyncedValue(value);
    if (value !== text.trim()) setText(value);
  }

  useEffect(() => () => clearTimeout(timerRef.current), []);

  function handleChange(event) {
    const nextText = event.target.value;
    setText(nextText);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => onSearch(nextText.trim()), SEARCH_DEBOUNCE_MS);
  }

  return (
    <Field
      label="Search"
      type="search"
      placeholder="Name or brand"
      maxLength={SEARCH_MAX_LENGTH}
      value={text}
      onChange={handleChange}
    />
  );
}

function SelectFilter({ label, value, options, onChange, error, disabled }) {
  return (
    <Field as="select" label={label} value={value} error={error} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </Field>
  );
}

function categoryOptions(categories) {
  const options = (categories ?? []).map((category) => ({ value: String(category.id), label: category.name }));
  return [{ value: "", label: "All categories" }, ...options];
}

export default function ProductFiltersBar({
  filters,
  onChange,
  categories,
  isCategoriesLoading,
  categoriesError,
  hasStockFilter = true,
  actions,
}) {
  return (
    <Toolbar actions={actions}>
      <SearchField value={filters.q} onSearch={(q) => onChange({ q }, { replace: true })} />
      <SelectFilter
        label="Category"
        value={filters.category}
        options={categoryOptions(categories)}
        onChange={(category) => onChange({ category })}
        error={categoriesError ? CATEGORIES_ERROR : undefined}
        disabled={isCategoriesLoading}
      />
      {hasStockFilter && (
        <SelectFilter
          label="Stock"
          value={filters.stock}
          options={STOCK_FILTER_OPTIONS}
          onChange={(stock) => onChange({ stock })}
        />
      )}
      <SelectFilter
        label="Visibility"
        value={filters.active}
        options={ACTIVE_FILTER_OPTIONS}
        onChange={(active) => onChange({ active })}
      />
    </Toolbar>
  );
}
