// Simple search box in the navigation bar: Enter opens /products?q=…
// TODO(day 4): replace with SearchBar.jsx (debounced 300 ms).

import { useState } from "react";
import { useNavigate } from "react-router";

const MAX_QUERY_LENGTH = 50;

export default function NavSearch() {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();

  function handleSubmit(event) {
    event.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/products?q=${encodeURIComponent(trimmed)}` : "/products");
  }

  return (
    <form role="search" className="nav-search" onSubmit={handleSubmit}>
      <label htmlFor="nav-search-input" className="visually-hidden">
        Search products
      </label>
      <input
        id="nav-search-input"
        type="search"
        className="nav-search__input"
        placeholder="Search products…"
        maxLength={MAX_QUERY_LENGTH}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <button type="submit" className="nav-search__button">
        Search
      </button>
    </form>
  );
}
