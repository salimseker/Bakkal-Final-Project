// Barcode lookup through our server (API.md §5 "Products & barcode"). The server
// asks Open Food Facts, waits at most 5 s and caches answers for 24 hours.

import { request } from "../http.js";

/**
 * GET /api/admin/barcode/:code → { barcode, name, brand, quantity, imageUrl }
 * (missing fields are null). Errors: 404 BARCODE_NOT_FOUND, 502 EXTERNAL_API_ERROR,
 * 504 EXTERNAL_API_TIMEOUT.
 */
export async function lookupBarcode(code, { signal } = {}) {
  const { data } = await request(`/api/admin/barcode/${encodeURIComponent(code)}`, { signal });
  return data;
}
