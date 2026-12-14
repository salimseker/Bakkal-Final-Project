// "Find an order" box: the admin types an order number (with or without "#")
// and presses Enter or "Find". The box follows the URL (back button, Clear).

import { useState } from "react";
import { Button, Field } from "../../../components/ui/index.js";
import { parseOrderNumber } from "./orderFilters.js";

const ORDER_NUMBER_MAX_LENGTH = 12;

export default function OrderSearchForm({ value, onSearch }) {
  const [text, setText] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  const [error, setError] = useState(null);

  if (value !== syncedValue) {
    setSyncedValue(value);
    setText(value);
    setError(null);
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (text.trim() === "") {
      onSearch("");
      return;
    }
    const orderNumber = parseOrderNumber(text);
    if (!orderNumber) {
      setError("Enter an order number, like 1042.");
      return;
    }
    setError(null);
    onSearch(orderNumber);
  }

  return (
    <form className="admin-order-search" role="search" onSubmit={handleSubmit} noValidate>
      <Field
        label="Order number"
        type="search"
        inputMode="numeric"
        placeholder="e.g. 1042"
        maxLength={ORDER_NUMBER_MAX_LENGTH}
        value={text}
        onChange={(event) => setText(event.target.value)}
        error={error}
        autoComplete="off"
      />
      <Button type="submit" variant="secondary">
        Find
      </Button>
    </form>
  );
}
