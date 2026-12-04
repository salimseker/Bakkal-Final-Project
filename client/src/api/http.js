// Fetch wrapper used by every API module. It always sends the login cookie,
// sends and reads JSON, and turns every failure into an ApiError so callers
// only need one catch:
//   const { data, meta } = await request("/api/products?page=2");
//   await request("/api/auth/login", { method: "POST", body: { email, password } });

const NETWORK_ERROR_MESSAGE = "Could not reach the server. Check your connection and try again.";
const UNKNOWN_ERROR_MESSAGE = "Something went wrong. Please try again.";

export const NETWORK_ERROR_CODE = "NETWORK_ERROR";

export class ApiError extends Error {
  constructor({ status, code, message, details }) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

// Returns the parsed body, or null when there is none (204, empty or non-JSON body).
async function readJson(response) {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function buildOptions({ method, body, signal }) {
  const hasBody = body !== undefined;
  return {
    method,
    signal,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(hasBody ? { "Content-Type": "application/json" } : {}),
    },
    ...(hasBody ? { body: JSON.stringify(body) } : {}),
  };
}

/**
 * Sends a request to the API and returns the whole envelope ({ data, meta }),
 * or null for 204 responses. Throws ApiError for non-2xx answers and for
 * network failures (status 0). An aborted request rethrows the AbortError.
 */
export async function request(path, { method = "GET", body, signal } = {}) {
  let response;
  try {
    response = await fetch(path, buildOptions({ method, body, signal }));
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ApiError({ status: 0, code: NETWORK_ERROR_CODE, message: NETWORK_ERROR_MESSAGE });
  }

  const payload = await readJson(response);

  if (!response.ok) {
    const error = payload?.error ?? {};
    throw new ApiError({
      status: response.status,
      code: error.code ?? "INTERNAL_ERROR",
      message: error.message ?? UNKNOWN_ERROR_MESSAGE,
      details: error.details,
    });
  }

  return payload;
}

/**
 * Field errors of a VALIDATION_ERROR as { field: message } for forms. When a
 * field has several problems, the first one is shown.
 */
export function fieldErrorsOf(error) {
  if (!(error instanceof ApiError) || !Array.isArray(error.details)) return {};
  return error.details.reduce((errors, { field, message }) => {
    if (!field || field in errors) return errors;
    return { ...errors, [field]: message };
  }, {});
}
