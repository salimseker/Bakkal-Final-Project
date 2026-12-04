// Limits how often one IP address may try to log in or register.
// Use ONE limiter instance for both routes so their requests are counted together.

import { rateLimit } from "express-rate-limit";
import { AUTH_RATE_LIMIT_MAX, AUTH_RATE_LIMIT_WINDOW_MS } from "../config/businessRules.js";
import { ApiError } from "../utils/ApiError.js";

export function createAuthRateLimiter({
  limit = AUTH_RATE_LIMIT_MAX,
  windowMs = AUTH_RATE_LIMIT_WINDOW_MS,
} = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    handler: (req, res, next) => {
      next(new ApiError(429, "RATE_LIMITED", "Too many attempts. Please try again in a few minutes."));
    },
  });
}
