// Returns `value` only after it has stopped changing for `delayMs`.
//   const debouncedQuery = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);

import { useEffect, useState } from "react";

export function useDebouncedValue(value, delayMs) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
