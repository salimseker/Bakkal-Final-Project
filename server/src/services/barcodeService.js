// Looks a barcode up on Open Food Facts so the admin can pre-fill the product form.
// Only the lookup lives here; the route decides who may call it.
//
//   - 5 second timeout (AbortSignal.timeout) -> 504 EXTERNAL_API_TIMEOUT
//   - the API answers with an error or cannot be reached -> 502 EXTERNAL_API_ERROR
//   - unknown barcode -> 404 BARCODE_NOT_FOUND
//   - successful answers are cached in memory for 24 hours (errors are never cached)

import { ApiError } from "../utils/ApiError.js";

const BASE_URL = "https://world.openfoodfacts.org/api/v2/product";
const FIELDS = "product_name,brands,quantity,image_front_url";
const USER_AGENT = "Bakkal/1.0 (CMP309 student project)";
const TIMEOUT_MS = 5_000;
const CACHE_TTL_MS = 24 * 60 * 60 * 1_000;
const MAX_CACHED_BARCODES = 500;

function externalError() {
  return new ApiError(502, "EXTERNAL_API_ERROR", "The barcode service returned an error. Try again later.");
}

// Open Food Facts leaves fields out or sends empty strings; both mean "no value".
function cleanText(value) {
  if (typeof value !== "string") {
    return null;
  }
  const text = value.trim();
  return text === "" ? null : text;
}

function cleanImageUrl(value) {
  const text = cleanText(value);
  if (!text) {
    return null;
  }
  try {
    return ["http:", "https:"].includes(new URL(text).protocol) ? text : null;
  } catch {
    return null;
  }
}

function toBarcodeInfo(barcode, product) {
  // "brands" is a comma separated list ("Sütaş, Danone"); the first one is the main brand.
  const brand = cleanText(product.brands?.split?.(",")[0]);
  return {
    barcode,
    name: cleanText(product.product_name),
    brand,
    quantity: cleanText(product.quantity),
    imageUrl: cleanImageUrl(product.image_front_url),
  };
}

function isTimeout(error) {
  return error?.name === "TimeoutError" || error?.name === "AbortError";
}

async function requestProduct(barcode) {
  let response;
  try {
    // globalThis.fetch is read at call time so tests can replace it.
    response = await globalThis.fetch(`${BASE_URL}/${barcode}.json?fields=${FIELDS}`, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    if (isTimeout(error)) {
      throw new ApiError(504, "EXTERNAL_API_TIMEOUT", "The barcode service did not answer in time. Try again.");
    }
    throw externalError();
  }

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw externalError();
  }

  let body;
  try {
    body = await response.json();
  } catch (error) {
    if (isTimeout(error)) {
      throw new ApiError(504, "EXTERNAL_API_TIMEOUT", "The barcode service did not answer in time. Try again.");
    }
    throw externalError();
  }
  // status 1 = found, 0 = not found (the API may answer 200 with status 0).
  return body?.status === 1 && body.product ? body.product : null;
}

export function createBarcodeService() {
  const cache = new Map(); // barcode -> { value, expiresAt }

  function remember(barcode, value) {
    if (cache.size >= MAX_CACHED_BARCODES) {
      cache.delete(cache.keys().next().value); // the oldest entry
    }
    cache.set(barcode, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  return {
    /**
     * @param {string} barcode 8-14 digits, already validated
     * @returns {Promise<{ barcode: string, name: string|null, brand: string|null, quantity: string|null, imageUrl: string|null }>}
     */
    async lookup(barcode) {
      const cached = cache.get(barcode);
      if (cached && cached.expiresAt > Date.now()) {
        return cached.value;
      }
      cache.delete(barcode);

      const product = await requestProduct(barcode);
      if (!product) {
        throw new ApiError(404, "BARCODE_NOT_FOUND", "No product was found for this barcode.");
      }

      const info = toBarcodeInfo(barcode, product);
      remember(barcode, info);
      return info;
    },
  };
}
