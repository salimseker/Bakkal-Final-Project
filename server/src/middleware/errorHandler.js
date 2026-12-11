// The last middleware in the chain: turns every error into the JSON error format.
// Details are logged on the server; the client never receives a stack trace.

import { ApiError } from "../utils/ApiError.js";

function sendError(res, status, code, message, details) {
  const error = { code, message };
  if (details !== undefined) {
    error.details = details;
  }
  res.status(status).json({ error });
}

// Express recognises error handlers by their four parameters.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof ApiError) {
    sendError(res, err.status, err.code, err.message, err.details);
    return;
  }

  // express.json() sets this type when the body is not valid JSON.
  if (err.type === "entity.parse.failed") {
    sendError(res, 400, "INVALID_JSON", "The request body is not valid JSON.");
    return;
  }

  // express.json() sets this type when the body is bigger than the limit.
  if (err.type === "entity.too.large") {
    sendError(res, 413, "PAYLOAD_TOO_LARGE", "The request body is too large.");
    return;
  }

  console.error(err);
  sendError(res, 500, "INTERNAL_ERROR", "Something went wrong. Please try again.");
}
