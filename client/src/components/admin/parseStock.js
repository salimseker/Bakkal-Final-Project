// Parses the quick stock box. Same limits as the server (API.md: stock is an
// integer 0–100 000).

export const MAX_STOCK = 100_000;
const WHOLE_NUMBER = /^\d+$/;

/** "12" → 12; null when the text is not a whole number between 0 and MAX_STOCK. */
export function parseStock(text) {
  const trimmed = text.trim();
  if (!WHOLE_NUMBER.test(trimmed)) return null;
  const stock = Number(trimmed);
  return stock <= MAX_STOCK ? stock : null;
}
