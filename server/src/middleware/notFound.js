// Answers requests that no route handled, in the JSON error format.

import { ApiError } from "../utils/ApiError.js";

export function notFound(req, res, next) {
  next(new ApiError(404, "NOT_FOUND", `No route for ${req.method} ${req.originalUrl}.`));
}
