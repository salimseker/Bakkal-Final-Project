// Search box in the navigation bar, on every shop page.
// Typing opens /products?q=… once the user stops for SEARCH_DEBOUNCE_MS;
// Enter (or the Search button) goes there at once. On /products the box shows
// the current search, and follows the URL when it changes (Back, Clear filters).

import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { SEARCH_DEBOUNCE_MS, SEARCH_MAX_LENGTH } from "../../utils/constants.js";

const PRODUCTS_PATH = "/products";

function searchInUrl(location) {
  if (location.pathname !== PRODUCTS_PATH) return "";
  return (new URLSearchParams(location.search).get("q") ?? "").trim();
}

function searchPath(query) {
  return query ? `${PRODUCTS_PATH}?q=${encodeURIComponent(query)}` : PRODUCTS_PATH;
}

export default function SearchBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const urlQuery = searchInUrl(location);
  const [text, setText] = useState(urlQuery);
  const [shownQuery, setShownQuery] = useState(urlQuery);
  const timerRef = useRef(null);

  // The URL search changed: show it, unless the box already holds it. That
  // keeps what is being typed (for example a trailing space) after this box's
  // own search, and still follows Back, links and "Clear filters".
  if (urlQuery !== shownQuery) {
    setShownQuery(urlQuery);
    if (text.trim() !== urlQuery) setText(urlQuery);
  }

  // A pending search is dropped when the page changes or the bar unmounts,
  // so clicking a link right after typing does not jump back to the list.
  useEffect(() => () => clearTimeout(timerRef.current), [location.key]);

  function search(rawText, { isTyping }) {
    clearTimeout(timerRef.current);
    const query = rawText.trim();
    if (isTyping && query === urlQuery) return;
    // While typing on the list, replace the history entry so Back does not
    // step through every half-typed word.
    navigate(searchPath(query), { replace: isTyping && location.pathname === PRODUCTS_PATH });
  }

  function handleChange(event) {
    const value = event.target.value;
    setText(value);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => search(value, { isTyping: true }), SEARCH_DEBOUNCE_MS);
  }

  function handleSubmit(event) {
    event.preventDefault();
    search(text, { isTyping: false });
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
        maxLength={SEARCH_MAX_LENGTH}
        autoComplete="off"
        value={text}
        onChange={handleChange}
      />
      <button type="submit" className="nav-search__button">
        Search
      </button>
    </form>
  );
}
