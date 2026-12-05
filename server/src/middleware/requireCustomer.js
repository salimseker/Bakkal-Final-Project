// Lets only customers through (role "customer"). Must run after requireAuth.
// Not logged in -> 401, logged in as an admin -> 403.

import { ApiError } from "../utils/ApiError.js";

export function requireCustomer(req, res, next) {
  if (!req.user) {
    next(new ApiError(401, "UNAUTHORIZED", "Please log in to continue."));
    return;
  }
  if (req.user.role !== "customer") {
    next(new ApiError(403, "FORBIDDEN", "You do not have permission to do this."));
    return;
  }
  next();
}
